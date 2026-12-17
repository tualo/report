const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

function setup() {
    let field;
    const prompts = [];
    const alerts = [];
    const toasts = [];
    const deferred = [];
    const priceRequests = [];
    const ext = {
        define: (_, definition) => { field = definition; },
        defer: fn => deferred.push(fn),
        toast: config => toasts.push(config),
        Msg: {
            prompt: (title, message, callback) => prompts.push(callback),
            alert: (title, message, callback) => alerts.push({ title, message, callback })
        }
    };
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../src/js/both/field/SinglePriceDiscount.js'), 'utf8'), {
        Ext: ext,
        console
    });

    field.callParent = function (args) {
        if (typeof args[0] !== 'number') throw new Error('unexpected parent call');
        if (args[1].get('article') !== 'Rabatt') return args[0];
        let resolve, reject;
        const request = new Promise((done, fail) => { resolve = done; reject = fail; });
        resolve.reject = reject;
        priceRequests.push(resolve);
        return request;
    };

    const records = [];
    const store = {
        getRange: () => records.slice(),
        indexOf: record => records.indexOf(record)
    };
    function record(data) {
        const rec = {
            data: { article: '', amount: 1, singleprice: 0, net: 0, ...data },
            store: null,
            get(name) { return this.data[name]; },
            set(name, value) {
                const updates = typeof name === 'string' ? { [name]: value } : name;
                Object.assign(this.data, updates);
                if ('article' in updates || 'amount' in updates) {
                    field.convert(this.data.singleprice, this);
                }
                this.data.net = this.data.amount * this.data.singleprice;
            }
        };
        field.convert(rec.data.singleprice, rec);
        rec.store = store;
        records.push(rec);
        return rec;
    }
    return { field, record, records, prompts, alerts, toasts, deferred, priceRequests, store };
}

async function openPrompt(env) {
    env.deferred.shift()();
    env.priceRequests.shift()();
    await new Promise(resolve => setImmediate(resolve));
}

test('Rabatt berechnet den Anteil vorheriger Nettopositionen und setzt die Menge auf -1', async () => {
    const env = setup();
    env.record({ article: 'A', net: 100 });
    env.record({ article: 'B', net: 50 });
    env.record({ article: 'Rabatt', net: -10 });
    const discount = env.record();
    env.record({ article: 'C', net: 999 });

    discount.set('article', 'Rabatt');
    await openPrompt(env);
    env.prompts.shift()('ok', '12,5');
    assert.equal(discount.get('singleprice'), 17.5);
    assert.equal(discount.get('amount'), -1);
    assert.equal(discount.get('net'), -17.5);
    assert.equal(env.prompts.length, 0);
    assert.equal(env.priceRequests.length, 0);
});

test('Laden vorhandener Rabattpositionen öffnet keinen Dialog und ändert keinen Betrag', () => {
    const env = setup();
    const discount = env.record({ article: 'Rabatt', amount: -1, singleprice: 20 });
    discount.set('amount', -2);
    assert.equal(discount.get('singleprice'), 20);
    assert.equal(env.prompts.length, 0);
    assert.equal(env.deferred.length, 0);
});

test('eine neue Position mit Standardpreis öffnet beim ersten Artikelwechsel den Rabattdialog', async () => {
    const env = setup();
    const discount = env.record();
    delete discount._singlePriceDiscountState;
    discount.modified = { article: '' };
    discount.set('article', 'Rabatt');
    await openPrompt(env);
    assert.equal(env.prompts.length, 1);
    env.prompts.shift()('cancel', '');
    assert.equal(discount.get('article'), '');
});

test('ungültige Prozentwerte werden erneut abgefragt; Abbrechen stellt den Artikel wieder her', async () => {
    const env = setup();
    const discount = env.record({ article: 'A', singleprice: 12 });
    discount.set('article', 'Rabatt');
    await openPrompt(env);
    env.prompts.shift()('ok', '101');
    assert.equal(env.alerts.length, 1);
    env.alerts.shift().callback();
    env.prompts.shift()('cancel', '');
    assert.equal(discount.get('article'), 'A');
    assert.equal(discount.get('amount'), 1);
    assert.equal(discount.get('singleprice'), 12);
});

test('ein veralteter Dialog ändert keine inzwischen anderweitig gewählte Position', async () => {
    const env = setup();
    const discount = env.record();
    discount.set('article', 'Rabatt');
    await openPrompt(env);
    const callback = env.prompts.shift();
    discount.set('article', 'A');
    callback('ok', '50');
    assert.equal(discount.get('article'), 'A');
    assert.equal(discount.get('amount'), 1);
    assert.equal(discount.get('singleprice'), 0);
});

test('bei ungültigem Nettobetrag wird kein Rabatt berechnet', async () => {
    const env = setup();
    env.record({ article: 'A', net: 'ungültig' });
    const discount = env.record();
    discount.set('article', 'Rabatt');
    await openPrompt(env);
    env.prompts.shift()('ok', '50');
    assert.equal(env.alerts.length, 1);
    assert.equal(discount.get('article'), '');
    assert.equal(discount.get('amount'), 1);
});

test('die Eingabe wartet auf noch laufende Preisabfragen', async () => {
    const env = setup();
    const discount = env.record();
    discount.set('article', 'Rabatt');
    env.deferred.shift()();
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(env.prompts.length, 0);
    env.priceRequests.shift()();
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(env.prompts.length, 1);
    env.prompts.shift()('ok', '0');
    assert.equal(discount.get('singleprice'), 0);
    assert.equal(discount.get('amount'), -1);
});

test('ein Fehler bei der Preisabfrage setzt die Auswahl zurück und meldet den Fehler', async () => {
    const env = setup();
    const discount = env.record();
    discount.set('article', 'Rabatt');
    env.deferred.shift()();
    env.priceRequests.shift().reject(new Error('Netzwerkfehler'));
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(discount.get('article'), '');
    assert.equal(env.prompts.length, 0);
    assert.equal(env.toasts.length, 1);
});

test('eine abgelehnte Preisabfrage übernimmt keinen Rabatt', async () => {
    const env = setup();
    const discount = env.record();
    discount.set('article', 'Rabatt');
    env.deferred.shift()();
    env.priceRequests.shift()(false);
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(discount.get('article'), '');
    assert.equal(env.prompts.length, 0);
});

for (const toolkit of ['both', 'classic']) {
    test(`${toolkit}: eine verspätete Preisantwort überschreibt keinen neu gewählten Rabattartikel`, async () => {
        let field;
        let resolveResponse;
        const values = { article: 'A', singleprice: 5 };
        const rec = {
            store: {},
            data: values,
            get: name => values[name],
            set: (name, value) => { values[name] = value; }
        };
        vm.runInNewContext(fs.readFileSync(path.join(__dirname, `../src/js/${toolkit}/field/SinglePrice.js`), 'utf8'), {
            Ext: {
                define: (_, definition) => { field = definition; },
                isEmpty: value => value == null
            },
            fetch: () => new Promise(resolve => { resolveResponse = resolve; }),
            console
        });
        const request = field.queryArticles(5, rec);
        values.article = 'Rabatt';
        resolveResponse({ json: async () => ({ success: true, singleprice: 99, tax: 19 }) });
        await request;
        assert.equal(values.singleprice, 5);
        assert.equal(values.tax, undefined);
        assert.equal(values._queriedArticles, undefined);
    });
}

for (const classicFirst of [true, false]) {
    test(`classic-Preisermittlung bleibt für Rabattfelder verfügbar (classic zuerst: ${classicFirst})`, async () => {
        const classes = {};
        const pending = {};
        const context = {
            console,
            Ext: {
                isEmpty: value => value == null,
                id: () => 'combination-id',
                define(name, definition) {
                    if (definition.override) {
                        const apply = () => Object.assign(classes[definition.override].prototype, definition);
                        if (classes[definition.override]) apply();
                        else pending[definition.override] = apply;
                        return;
                    }
                    const parent = classes[definition.extend];
                    classes[name] = function () {};
                    classes[name].prototype = Object.assign(
                        Object.create(parent ? parent.prototype : null), definition
                    );
                    if (pending[name]) pending[name]();
                }
            },
            fetch: async () => ({ json: async () => ({
                success: true, singleprice: 20, tax: 19, unit: 'Stk', account: 1, combinations: []
            }) })
        };
        const load = file => vm.runInNewContext(
            fs.readFileSync(path.join(__dirname, '../src/js', file), 'utf8'), context
        );
        if (classicFirst) load('classic/field/SinglePrice.js');
        load('both/field/SinglePrice.js');
        load('both/field/SinglePriceDiscount.js');
        if (!classicFirst) load('classic/field/SinglePrice.js');

        const field = new classes['Tualo.report.data.field.SinglePriceDiscount']();
        const data = { article: 'A', amount: 1, singleprice: 0 };
        const rec = {
            data,
            store: { getRange: () => [] },
            get: name => data[name],
            set: (name, value) => { data[name] = value; }
        };
        await classes['Tualo.report.data.field.SinglePrice'].prototype.queryArticles.call(field, 0, rec);
        assert.equal(data.singleprice, 20);
        assert.equal(data.tax, 19);
    });
}
