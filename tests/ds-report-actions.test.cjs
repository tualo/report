const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

function controller(file, context = {}) {
    let result;
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../src/js', file), 'utf8'), {
        ...context,
        Ext: {
            define: (_, value) => { result = value; },
            Loader: { setPath() {} },
            ...context.Ext
        }
    });
    return result;
}

function reportRecord(id) {
    return { get: field => ({ id, tabellenzusatz: 'angebot' })[field] };
}

test('DS save delegates only for the open and ready report, canceling the normal DS save', () => {
    const report = reportRecord(41);
    let saved = 0;
    let collapsed = false;
    let ready = false;
    let canWrite = true;
    const scope = {
        ...controller('classic/blg/controller/Form.js'),
        dsPanel: { getViewModel: () => ({ get: () => canWrite }) },
        getViewModel: () => ({ get: () => report }),
        getView: () => ({ rendered: true, isVisible: () => true, getCollapsed: () => collapsed }),
        myPanel: { getController: () => ({ isReportReady: () => ready, save: () => saved++ }) }
    };
    assert.equal(scope.onDsSave(report), false);
    assert.equal(saved, 0);
    ready = true;
    assert.equal(scope.onDsSave(reportRecord(42)), false);
    assert.equal(saved, 0);
    assert.equal(scope.onDsSave(report), false);
    assert.equal(saved, 1);
    canWrite = false;
    assert.equal(scope.onDsSave(report), false);
    assert.equal(saved, 1);
    collapsed = true;
    assert.equal(scope.onDsSave(report), undefined);
});

test('DS minus always vetoes deletion and only offers to cancel one persisted document', () => {
    const canceled = [];
    const alerts = [];
    const scope = {
        ...controller('classic/blg/controller/Form.js', { Ext: { Msg: { alert: (...args) => alerts.push(args) } } }),
        getReportPanel: () => ({ getController: () => ({ rejectRecord: record => canceled.push(record) }) })
    };
    const selected = reportRecord(41);
    assert.equal(scope.onDsDelete([selected, reportRecord(42)]), false);
    assert.equal(scope.onDsDelete([reportRecord(-1)]), false);
    assert.deepEqual(canceled, []);
    assert.equal(alerts.length, 2);
    assert.equal(scope.onDsDelete([selected]), false);
    assert.deepEqual(canceled, [selected]);
});

test('the report save reached from DS sends report positions through the existing PUT endpoint', async () => {
    const calls = [];
    const record = reportRecord(41);
    record.set = () => {};
    let disabled = false;
    const view = {
        isDisabled: () => disabled,
        setDisabled: value => { disabled = value; },
        getForm: () => ({ findField: () => null })
    };
    const scope = {
        ...controller('lazy/controller/ReportPanel.js', {
            Ext: { isEmpty: value => value == null || value === '' },
            fetch: async (url, options) => {
                calls.push([url, options.method, JSON.parse(options.body)]);
                return { json: async () => ({ success: true, data: { id: 41 } }) };
            }
        }),
        getView: () => view,
        getViewModel: () => ({ get: () => record }),
        loadedReport: record,
        getReportHeader: () => ({ id: 41, referencenr: '001' }),
        positionsList: {
            getStore: () => ({ each: fn => fn({ getData: () => ({ id: 7, amount: 2, article: 'A' }) }) })
        },
        reportData: (type, id) => calls.push(['reportData', type, id]),
        reloadDsReport: id => calls.push(['reloadDsReport', id])
    };
    await scope.save();
    assert.deepEqual(calls, [
        ['./report/angebot/41', 'PUT', {
            id: 41, referencenr: '001', texts: [],
            positions: [{ id: 7, amount: 2, article: 'A', __id: 7, beleg: 41, reportnr: 41 }]
        }],
        ['reportData', 'angebot', 41],
        ['reloadDsReport', 41]
    ]);
    assert.equal(disabled, false);
});

test('confirmed cancellation uses the originally selected record and selects the new document without changing the original ID', async () => {
    const calls = [];
    let confirm;
    const selected = reportRecord(41);
    const newRecord = reportRecord('99');
    let selectedAfterReload;
    const list = {
        getStore: () => ({ load: ({ callback }) => callback([selected, newRecord], null, true) }),
        getSelectionModel: () => ({ select: record => { selectedAfterReload = record; } })
    };
    const view = { getDsPanel: () => ({ getComponent: () => list }) };
    const scope = {
        ...controller('lazy/controller/ReportPanel.js', {
            Ext: { Msg: { show: config => { confirm = config.fn; } } },
            fetch: async url => {
                calls.push(url);
                return { json: async () => ({ success: true, data: { id: 99 } }) };
            }
        }),
        getView: () => view
    };
    scope.rejectRecord(selected);
    await confirm('no');
    assert.deepEqual(calls, []);
    scope.rejectRecord(selected);
    await confirm('yes');
    assert.deepEqual(calls, ['./rejectreport/angebot/41']);
    assert.equal(selectedAfterReload, newRecord);
    assert.equal(selected.get('id'), 41);
});
