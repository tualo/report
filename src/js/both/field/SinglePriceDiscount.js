Ext.define('Tualo.report.data.field.SinglePriceDiscount', {
    extend: 'Tualo.report.data.field.SinglePrice',
    alias: [
        'data.field.tualoreportsinglepricediscount'
    ],

    convert: function (value, rec) {
        console.log('convert', value, rec);
        let article = rec.get('article'),
            state = rec._singlePriceDiscountState;
        if (!state) {
            state = rec._singlePriceDiscountState = {
                article: rec.modified && Object.prototype.hasOwnProperty.call(rec.modified, 'article')
                    ? rec.modified.article : article,
                pending: [],
                selection: 0
            };
        }

        let previousArticle = state.article,
            changed = previousArticle !== article;
        state.article = article;
        if (changed) state.selection++;

        if (article !== 'Rabatt') {
            return this.callParent(arguments);
        }

        if (changed && rec.store) {
            let selection = state.selection,
                store = rec.store;

            this.queryArticles(value, rec);
            Ext.defer(() => {
                Promise.all(state.pending.slice()).then(() => {
                    if (rec.store !== store || rec.get('article') !== 'Rabatt' ||
                        state.selection !== selection || store.indexOf(rec) === -1) return;
                    if (state.errorSelection === selection) {
                        rec.set('article', previousArticle || '');
                        return;
                    }
                    this.promptDiscount(rec, store, state, selection, previousArticle);
                });
            }, 1);
        }

        return value;
    },

    queryArticles: function (value, rec) {
        let state = rec._singlePriceDiscountState,
            selection = state.selection,
            request = this.callParent(arguments);

        if (request && typeof request.then === 'function') {
            let pending = request.catch((error) => {
                console.error('Artikelpreis konnte nicht ermittelt werden:', error);
                if (state.selection === selection) state.errorSelection = selection;
                Ext.toast({
                    title: 'Fehler',
                    html: 'Der Artikelpreis konnte nicht ermittelt werden.',
                    align: 't'
                });
            }).then((result) => {
                if (result === false && state.selection === selection) state.errorSelection = selection;
                let index = state.pending.indexOf(pending);
                if (index !== -1) state.pending.splice(index, 1);
            });
            state.pending.push(pending);
        }
        return request;
    },

    promptDiscount: function (rec, store, state, selection, previousArticle) {
        let isCurrent = () => rec.store === store && store.indexOf(rec) !== -1 &&
            rec.get('article') === 'Rabatt' && state.selection === selection;

        Ext.Msg.prompt('Rabatt', 'Bitte den prozentualen Nachlass eingeben:', (button, text) => {
            if (!isCurrent()) return;

            if (button !== 'ok') {
                rec.set('article', previousArticle || '');
                return;
            }

            let input = String(text || '').trim().replace(',', '.'),
                percent = Number(input);
            if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(input) || percent > 100) {
                Ext.Msg.alert('Ungültiger Rabatt', 'Bitte einen Prozentsatz zwischen 0 und 100 eingeben.', () => {
                    if (isCurrent()) this.promptDiscount(rec, store, state, selection, previousArticle);
                });
                return;
            }

            let records = store.getRange(),
                index = records.indexOf(rec),
                total = 0;
            for (let i = 0; i < index; i++) {
                let net = records[i].get('net');
                if (net === null || net === undefined || net === '' || !Number.isFinite(Number(net))) {
                    Ext.Msg.alert('Fehler', 'Der Nettobetrag einer vorherigen Position ist ungültig.');
                    rec.set('article', previousArticle || '');
                    return;
                }
                total += Number(net);
            }

            rec.set({
                amount: -1,
                singleprice: Number((total * percent / 100).toFixed(5))
            });
        });
    }
});
