Ext.define('Tualo.report.lazy.controller.ReportPanel', {
    extend: 'Ext.app.ViewController',
    alias: 'controller.lazy_report_panel',

    createConvertMenu: function () {
        let me = this;
        if (me.getViewModel().get('record').get('tabellenzusatz').length >= 3) {
            Tualo.Ajax.request({
                url: './report-convertlist/' + me.getViewModel().get('record').get('tabellenzusatz'),
                params: {
                },
                scope: me,
                json: function (o) {
                    if (o.success) {
                        let btn = me.lookupReference('convertBTN'),
                            menu = btn.getMenu();
                        menu.removeAll();
                        o.data.forEach(function (elm) {
                            menu.add({
                                text: elm.bezeichnung,
                                scope: me,
                                handler: function (btn) {

                                    Ext.MessageBox.confirm('Frage', elm.frage, async function (btn) {
                                        if (btn == 'yes') {
                                            let resData = await fetch('./report-convert/' + me.getViewModel().get('record').get('tabellenzusatz') + '/' + me.getViewModel().get('record').get('id') + '/' + elm.totype);
                                            let data = await resData.json();
                                            if (data.success) {
                                                window.open('#ds/view_blg_list_' + elm.totype + '/id/' + data.data.id, '_blank');
                                            } else {
                                                let msg = data.msg;
                                                if (!msg) msg = "Leider ist ein unbekannter Fehler aufgetreten.";
                                                Ext.toast({
                                                    html: msg,
                                                    title: 'Fehler',
                                                    width: 200,
                                                    align: 't'
                                                });
                                            }
                                        }
                                    }, me);

                                }
                            });
                            btn.setHidden(false);
                        });
                    }
                }
            });
        } else {
            let btn = me.lookupReference('convertBTN');
            btn.setHidden(true);
        }
    },

    onFormFieldChanged: function (fld, oldValue, newValue) {

        let me = this, sel = null, view = this.getView();
        if (fld.name == 'referencenr') {
            if (typeof fld.getStore == 'function') {
                console.log('onFormFieldChanged', arguments, fld.getStore().isLoaded());
                if (
                    (typeof fld.picker != 'undefined') &&
                    (typeof fld.picker.getSelection == 'function')
                ) {
                    sel = fld.picker.getSelection();
                    console.log('onFormFieldChanged !!!', arguments, fld.name);
                    if (sel.length > 0) {
                        if (sel[0].get('__rownumber') == 0) return;

                        const referencenr = this.resolveReferenceNr(sel[0].get('referencenr'), sel[0].get('kundennummer'));
                        if (referencenr === undefined) return;

                        view.getForm().setValues({
                            referencenr: referencenr,
                            costcenter: sel[0].get('costcenter'),
                            address: sel[0].get('address')
                        });

                    }
                }
            }
        }
    },
    resolveReferenceNr: function (...candidates) {
        return candidates.find(value => (typeof value === 'string' || Number.isInteger(value))
            && !['', '0'].includes(String(value).trim()));
    },

    getAddress: async function (referencenr) {

        let flds = Ext.ComponentQuery.query('[name=referencenr]'),
            hdr = this.getView().getComponent('header'); //.getComponent('reportheader');


        for (let i = 0; i < flds.length; i++) {
            let fld = flds[i];

            if (hdr.down(fld)) {

                let store = fld.getStore(),
                    r = store.findRecord('referencenr', referencenr, 0, false, false, true);

                if (r) {
                    console.log(r.get('address'));
                    return r.get('address');
                }
                if (store.isLoaded() == false) {

                    // await timeout to wait for store to load
                    await new Promise(resolve => setTimeout(resolve, 1500));
                    r = store.findRecord('referencenr', referencenr, 0, false, false, true);
                    if (r) {
                        console.log(r.get('address'));
                        return r.get('address');
                    }
                    /*
                    setTimeout(() => {
                        this.getAddress(referencenr);
                    }, 500);
                    */
                }
            }
        };
        return null;
    },

    loadRecord: function (record) {
        console.log('loadRecord>>>>>>>>>>>>>>>>>>>', record);
        this.loadedReport = null;
        this.getViewModel().set('record', record);
        this.getViewModel().set('loadedRecord', record.data);

        if (!Ext.isEmpty(record)) {
            if (typeof this.positionsList == 'undefined') {
                this.initializeReport();
                this.getViewModel().set('initialized', true);
            } else {
                this.reportData(
                    this.getViewModel().get('record').get('tabellenzusatz'),
                    this.getViewModel().get('record').get('id')
                );
            }
        }
    },
    getReportHeader: function () {
        let form = this.getView().getForm(),
            values = form.getValues(false, false, false, true),
            original = this.getViewModel().get('loadedRecord'),
            o = { ...values, ...original },
            referenceField = form.findField('referencenr');
        if (referenceField) {
            o.referencenr = referenceField.getValue();
            if ('costcenter' in values) o.costcenter = values.costcenter;
            if ('address' in values) o.address = values.address;

            // The reference dropdown uses a combined customer and cost center key.
            if (typeof o.referencenr === 'string') {
                let relation = o.referencenr.match(/^([^|]*)\|(-?[0-9]+)$/);
                if (relation) {
                    o.referencenr = relation[1];
                    o.costcenter = Number(relation[2]);
                }
            }
        }
        o.referencenr = this.resolveReferenceNr(
            o.referencenr, 'kundennummer' in values ? values.kundennummer : o.kundennummer
        );
        for (let k in o) {
            if (o.hasOwnProperty(k)) {
                if (o[k] == null) delete o[k];
                if (o[k] instanceof Date) o[k] = Ext.util.Format.date(o[k], 'Y-m-d');
            }
        }
        return o;
    },
    isReportReady: function () {
        return !!this.loadedReport && this.loadedReport === this.getViewModel().get('record');
    },
    save: async function () {
        const view = this.getView();
        if (view.isDisabled()) return;
        if (!this.isReportReady()) {
            Ext.toast({ html: 'Der Beleg ist noch nicht geladen.', title: 'Speichern nicht möglich', align: 't' });
            return;
        }
        const record = this.getViewModel().get('record');
        let o = this.getReportHeader(),
            referenceField = view.getForm().findField('referencenr');
        if (o.referencenr === undefined) {
            const message = 'Bitte eine Kundennummer auswählen.';
            if (referenceField) {
                referenceField.markInvalid(message);
                referenceField.focus();
            }
            Ext.toast({ html: message, title: 'Fehler beim Speichern', align: 't' }, 2000);
            return;
        }
        view.setDisabled(true);
        const isnew = o.id <= 0;
        o.texts = []

        if (this.headtextElement) {
            console.log('headtextElement', this.headtextElement, this.headtextElement.getValue())
            o.texts.push(
                {
                    type: 'head',
                    typ: 'head',
                    text: this.headtextElement.getValue()
                }
            )
        }

        if (this.foottextElement) {
            console.log('headtextElement', this.foottextElement, this.foottextElement.getValue())
            o.texts.push(
                {
                    type: 'foot',
                    typ: 'foot',
                    text: this.foottextElement.getValue()
                }
            )
        }
        //        this.getView().getComponent('reportheader')

        o.positions = [];
        this.positionsList.getStore().each((item) => {

            let d = item.getData();
            if (
                d.amount != null
                && !Ext.isEmpty(d.article)
                // && d.tax != null
            ) {
                for (let k in d) {
                    if (d.hasOwnProperty(k)) {
                        if (d[k] == null) delete d[k];
                        if (d[k] instanceof Date) d[k] = Ext.util.Format.date(d[k], 'Y-m-d');
                    }
                }
                if (!Ext.isEmpty(d.article))
                    if (d.id != 0) d.__id = d.id; // keep the original pos id
                if (isnew) {
                    delete d.id;
                } else {
                    d.beleg = o.id;
                    d.reportnr = o.id;
                }
                if (d.id == 0) delete d.id;
                o.positions.push(d);
                /*
                if ((d.id == 0) && (d.amount == 0)) {
                    // ignore emtpy lines
    
                } else {
                    if (d.id != 0) d.__id = d.id; // keep the original pos id
                    if (!Ext.isEmpty(d.article))
                        o.positions.push(d);
                }
                    */
            }
        });


        if (o.positions.length == 0) {
            Ext.toast({
                html: "Es gibt keine Positionen zum Speichern",
                closable: false,
                align: 't',
                slideInDuration: 400,
                minWidth: 400
            });
            view.setDisabled(false);
            return;
        }



        let data;
        try {
            const response = await fetch('./report/' + record.get('tabellenzusatz') + '/' + record.get('id'), {
                method: 'PUT',
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify(o)
            });
            data = await response.json();
        } catch (error) {
            console.error('Beleg konnte nicht gespeichert werden:', error);
            Ext.toast({ html: 'Das Ergebnis der Speicherung konnte nicht ermittelt werden.', title: 'Fehler beim Speichern', align: 't' });
            return;
        } finally {
            if (!view.destroyed) view.setDisabled(false);
        }
        if (data.success) {
            if (view.destroyed) return;
            if (this.getViewModel().get('record') === record) {
                record.set(data.data);
                this.reportData(record.get('tabellenzusatz'), data.data.id);
            }
            this.reloadDsReport(data.data.id);
        } else {

            Ext.toast({
                html: data.msg,
                title: 'Fehler beim Speichern',
                align: 't'
            }, 2000);
        }

    },
    openPresets: function () {
        let me = this,
            wnd = Ext.create('Ext.Window', {
                title: 'Artikelvorgaben',
                width: 600,
                height: 600,
                layout: {
                    type: 'vbox',
                    align: 'stretch'
                },
                items: [{
                    xtype: 'textfield',
                    emptyText: "Suchen ...",
                    triggers: {
                        bar: {
                            weight: 0,
                            cls: Ext.baseCSSPrefix + "form-clear-trigger",
                            handler: function (field) {
                                field.setValue("");
                                let store = field.up('window').getComponent('list').getStore(),
                                    params = store.getProxy().getExtraParams();
                                if (Ext.isEmpty(params)) { params = {}; };
                                delete params.filter_by_search;
                                delete params.search;
                                store.getProxy().setExtraParams(params);
                                store.load();
                                // field.up('window').getController().setViewType("list");
                            }
                        }
                    },
                    listeners: {
                        specialkey: function (field, e) {
                            if (e.getKey() == e.ENTER) {
                                let store = field.up('window').getComponent('list').getStore();
                                store.getProxy().setExtraParam("filter_by_search", 1);
                                //                store.getProxy().setExtraParam("fulltext",2);
                                store.getProxy().setExtraParam("search", field.getValue());
                                store.load();
                                // field.up('window').getController().setViewType("list");
                            }
                        }
                    },
                }, {


                    title: null,
                    itemId: 'list',
                    xtype: 'dslist_view_editor_blg_sets_artikel',
                    store: {
                        type: 'view_editor_blg_sets_artikel_store',
                        autoLoad: true,
                    },
                    listeners: {
                        scope: this,
                        itemdblclick: function (view, use_record) {
                            console.log('itemdblclick', view, use_record);
                            let records = this.positionsList.getSelection(),
                                data = use_record.data;
                            if (records.length > 0) {
                                let record = records[0];

                                // record.set(data);
                                try {
                                    record.set('article', data.artikel);
                                    record.set('notes', data.bemerkung);
                                    record.set('bemerkung', data.bemerkung);
                                    record.set('amount', data.anzahl);
                                    record.set('singleprice', data.epreis);
                                    record.set('unit', data.einheit);
                                    record.set('einheit', data.einheit);
                                    record.set('einheit_symbol', data.einheit_symbol);
                                    record.set('tax', 19);
                                    if (data.materialanteil)
                                        record.set('materialanteil', data.materialanteil);
                                    if (data.materialanteil)
                                        record.set('materialanteil', data.materialanteil);
                                } catch (e) {
                                    console.error(e);
                                }
                            } else {

                                let record = Ext.create('Tualo.DataSets.model.View_editor_blg_pos_' + me.getViewModel().get('record').get('tabellenzusatz'), data);
                                record.set('article', data.artikel);
                                record.set('notes', data.bemerkung);
                                record.set('bemerkung', data.bemerkung);
                                record.set('amount', data.amount);
                                record.set('singleprice', data.epreis);
                                record.set('unit', data.einheit);
                                record.set('tax', 19);

                                this.positionsList.getStore().add(record);

                            }
                            view.up('window').close();
                        }
                    },
                    flex: 1,
                }]
            });
        wnd.show();
        let size0 = Ext.getApplication().getMainView().getSize();
        wnd.setPosition(size0.width * 0.025, size0.height * 0.10);
        size0.width = size0.width * 0.95;
        size0.height = size0.height * 0.75;
        wnd.setSize(size0);

    },
    reportData: async function (tabellenzusatz, id) {
        let view = this.getView(),
            model = this.getViewModel();
        const source = model.get('record');
        const request = this.reportRequest = {};
        this.loadedReport = null;
        view.fireEvent('report_loading', this);
        view.getForm().reset(true);
        if (this.positionsList)
            this.positionsList.getStore().removeAll();

        if (typeof tabellenzusatz == 'undefined') return;

        if (id < 0) {
            if (
                view.getViewModel().get('record').get('bezugsnummer') == "" ||
                view.getViewModel().get('record').get('bezugsnummer') == null) {


                view.getViewModel().get('record').set('bezugsnummer', view.getViewModel().get('record').get('kundennummer'));

            }



        }
        const config = model.get('config');
        const isCurrent = () => !view.destroyed && this.reportRequest === request &&
            model.get('record') === source && String(source.get('id')) === String(id);
        let data;
        try {
            const response = await fetch('./report/' + tabellenzusatz + '/' + id, {
                method: 'POST',
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify(source.getData())
            });
            data = await response.json();
        } catch (error) {
            console.error('Beleg konnte nicht geladen werden:', error);
            if (isCurrent()) Ext.Msg.alert('Fehler', 'Der Beleg konnte nicht geladen werden.');
            return;
        }
        if (!isCurrent()) return;
        if (data.success) {
                let positions = [],
                    loadedHeader = data.data;

            if (!Ext.isEmpty(model.get('loadedRecord'))) {
                // merge loadedRecord into the new record
                data.data = Ext.apply({}, model.get('loadedRecord'), data.data);
                console.log('merged data', data.data);
            }
            const referencenr = this.resolveReferenceNr(
                data.data.referencenr, loadedHeader.referencenr, data.data.kundennummer, loadedHeader.kundennummer
            );
            if (referencenr !== undefined) data.data.referencenr = referencenr;

            let record = Ext.create('Tualo.DataSets.model.View_editor_blg_hdr_' + tabellenzusatz, data.data);

            console.log('reportData', record.data, view.getForm().getValues());

            if (Ext.isEmpty(record.data.address)) {

                record.data.address = await this.getAddress(record.data.referencenr);
            }
            if (!isCurrent()) return;
            const form = view.getForm(),
                referenceField = form.findField('referencenr');
            if (referencenr !== undefined &&
                referenceField?.tablename === 'view_editor_relation_' + tabellenzusatz &&
                referenceField.valueField === 'id') {
                form.setValues({ ...record.data, referencenr: referencenr + '|' + (record.data.costcenter ?? 0) });
            } else {
                form.setValues(record.data);
            }

            if (!Ext.isEmpty(data.data.positions)) {
                data.data.positions.forEach((item) => {
                    let pos = { ...item };
                    console.log('reportData positions', item, pos);
                    for (let k in config.translations.pos) {
                        let o = config.translations.pos[k][0];
                        //pos[o.column_name] = item[k];
                        if (typeof item[o.column_name] != 'undefined') {
                            pos[k] = item[o.column_name];
                            console.log('reportData positions translation', k, o.column_name, item[k]);
                        }
                    }
                    console.log('reportData positions 2', item, pos);
                    let precord = Ext.create('Tualo.DataSets.model.View_editor_blg_pos_' + tabellenzusatz, pos);
                    positions.push(precord);
                });
            }

            if (this.headtextElement) {
                if (typeof this.headtextElement.setRecord == 'function') {
                    this.headtextElement.setRecord(record);
                }
                this.headtextElement.setValue(config.defaultheadtext);
            }
            if (this.foottextElement) {
                if (typeof this.foottextElement.setRecord == 'function') {
                    this.foottextElement.setRecord(record);
                }
                this.foottextElement.setValue(config.defaultfoottext);
            }

            if (!Ext.isEmpty(data.data.texts)) {
                data.data.texts.forEach((item) => {
                    if (item.type == 'head') {
                        if (this.headtextElement) {
                            if (item.text) {
                                this.headtextElement.setValue(item.text);
                            }
                            if (item.txt) {
                                this.headtextElement.setValue(item.txt);
                            }
                        }
                    }
                    if (item.type == 'foot') {
                        if (this.foottextElement) {
                            if (item.text) {
                                this.foottextElement.setValue(item.text);
                            }
                            if (item.txt) {
                                this.foottextElement.setValue(item.txt);
                            }
                        }
                    }
                });
            }

            if (positions.length == 0) {
                positions.push(Ext.create('Tualo.DataSets.model.View_editor_blg_pos_' + tabellenzusatz, {

                    pricetype: model.get('pricetype')
                }));
            }

            this.positionsList.getStore().loadData(positions);

            this.loadedReport = source;
            this.getView().fireEvent('report_ready', this);
        } else {
            Ext.Msg.alert('Fehler', Ext.String.htmlEncode(data.msg || 'Der Beleg konnte nicht geladen werden.'));
        }
    },


    removeUneccessaryFields: function (list) {
        list.forEach((item) => {
            delete item['bind'];
            // delete item['listeners'];
            if (item.items) {
                item.items = this.removeUneccessaryFields(item.items);
            }
        });
        return list;
    },
    setReportView: function (list) {
        list.forEach((item) => {
            item.reportView = this.getView();
            item.reportList = this.positionsList;
            console.log(item, item.name)
            if (
                (item.name == 'preisorientierung') ||
                (item.name == 'pricetype')
            ) {
                item.value = model.get('pricetype');
            }
            // delete item['listeners'];
            if (item.items) {
                item.items = this.setReportView(item.items);
            }
        });
        return list;
    },
    hideSaveButton: function () {
        try {
            let toolbar_items = this.getView().up().up().down('toolbar').items;
            toolbar_items.each((item) => {
                if (
                    (item.glyph == 'save') ||
                    (item.glyph == 'history')
                ) {
                    item.setHidden(true);
                }
            });
        } catch (e) { }
    },
    initializeReport: async function () {
        let me = this,
            model = this.getViewModel(),
            record = model.get('record'),
            tabellenzusatz = record.get('tabellenzusatz');

        window.reportPanel = this;
        window.reportPanelModel = model;
        window.reportPanelRecord = record;
        // this.hideSaveButton();

        tabellenzusatz = tabellenzusatz.toLowerCase().replace(/[^a-z0-9_]/g, '');

        if (this.getViewModel().get('initializeReport') === true) return;
        this.getViewModel().set('initializeReport', true);
        this.createConvertMenu();

        console.log('initializeReport', record.get('tabellenzusatz'));
        if (Ext.isEmpty(tabellenzusatz)) {
            Ext.toast('Die Beleg-Liste ist nicht konfiguriert', 2000);
            console.info('Die Beleg-Liste ist nicht konfiguriert. Bitte den Datenstamm view_editor_blg_pos_' + tabellenzusatz + ' anpassen.');
            return;
        }
        let config = await fetch('./reportconfig/' + tabellenzusatz).then((response) => { return response.json() });
        if (config.success) {
            this.getViewModel().set('config', config);

            if (Ext.isEmpty(Ext.ClassManager.getByAlias('widget.dslist_view_editor_blg_pos_' + tabellenzusatz))) {
                Ext.toast('Die Beleg-Liste ist nicht konfiguriert', 2000);
                console.info('Die Beleg-Liste ist nicht konfiguriert. Bitte den Datenstamm view_editor_blg_pos_' + tabellenzusatz + ' anpassen.');
                return;
            }
            if (Ext.isEmpty(Ext.ClassManager.getByAlias('widget.dslist_view_editor_blg_hdr_' + tabellenzusatz))) {
                Ext.toast('Der Belegkopf ist nicht konfiguriert', 2000);
                console.info('Der Belegkopf ist nicht konfiguriert. Bitte den Datenstamm view_editor_blg_hdr_' + tabellenzusatz + ' anpassen.');
                return;
            }

            this.positionsList = Ext.create({
                title: null,
                border: true,
                xtype: 'dslist_view_editor_blg_pos_' + tabellenzusatz,
                features: {
                    ftype: 'summary',
                    dock: 'bottom'
                },
                plugins: {
                    gridfilters: true,
                    cellediting: {
                        clicksToEdit: 1,
                        listeners: {
                            scope: this,
                            edit: function (editor, fld) {
                                this.checkAutoNewRow(fld.rowIdx);
                                this.positionsList.fireEvent('edited', fld.record, fld);
                                return true;
                            }
                        }
                    }
                },
                store: {
                    type: 'json',
                    getHeader: this.getReportHeader.bind(this),
                    model: 'Tualo.DataSets.model.View_editor_blg_pos_' + tabellenzusatz,
                },

                listeners: {
                    "drop": "onDropGrid"
                    /*
                        itemcontextmenu: function (view, record, item, index, e) {
                            e.stopEvent();
                            let me = this;
                            alert('contextmenu');
                        }*/
                }
            })


            config.header = this.setReportView(config.header);
            /*let hdr = Ext.create({
                //scrollable: 'y',
                xtype: 'panel',
                defaults: {
                    labelWidth: 150,
                },
                items: this.removeUneccessaryFields(config.header),
            });
            */

            let headerFields = this.removeUneccessaryFields(config.header);
            console.log('headerFields', headerFields);
            this.getView().getComponent('header').removeAll();
            this.getView().getComponent('header').add(headerFields);
            this.getView().getComponent('reportlist').add(this.positionsList);



            if (Ext.isEmpty(config.headtext)) {
                this.getView().getComponent('reportheader').setHidden(true);
            } else {
                this.getView().getComponent('reportheader').setHidden(false);
                console.log('headtext config', config.headtext);

                config.headtext.record = record;
                let cpm = Ext.create(config.headtext);
                this.headtextElement = cpm;

                this.getView().getComponent('reportheader').add(cpm);
            }
            if (Ext.isEmpty(config.foottext)) {
                this.getView().getComponent('reportfooter').setHidden(true);
            } else {
                config.foottext.record = record;
                this.getView().getComponent('reportfooter').setHidden(false);
                let cpm = Ext.create(config.foottext);
                this.foottextElement = cpm;
                this.getView().getComponent('reportfooter').add(cpm);
            }

            if (config.renderer) {
                this.getViewModel().set('renderer', config.renderer);
                let menuItems = [],
                    viewEye = this.getView().getComponent('tools').getComponent('openView');
                config.renderer.forEach((item) => {
                    menuItems.push({
                        text: item.label,
                        pug_template: item.pug_template,
                        useremote: item.useremote
                    });

                });

                if (menuItems.length > 1) {
                    if (viewEye) {
                        if (typeof viewEye.setMenu === 'function') {
                            viewEye.setMenu(
                                Ext.create('Ext.menu.Menu', {
                                    items: menuItems
                                }), true);
                        }
                    }
                }
            }
        }
        this.reportData(this.getViewModel().get('record').get('tabellenzusatz'), this.getViewModel().get('record').get('id'));

    },

    checkAutoNewRow: function (rowIndex) {
        let tabellenzusatz = this.getViewModel().get('record').get('tabellenzusatz'),
            store = this.positionsList.getStore(),
            doNotAdd = false;

        console.log('checkAutoNewRow', rowIndex, store.getCount(), this.positionsList);
        if (typeof rowIndex == 'undefined') rowIndex = -1;
        if ((doNotAdd === false) && (rowIndex === store.getCount() - 1)) {
            store.add(

                Ext.create('Tualo.DataSets.model.View_editor_blg_pos_' + tabellenzusatz, {
                    position: store.getCount() + 1,
                    pos: store.getCount() + 1,
                })
            );
        }
        return true;
    },

    openView: function () {
        console.log(arguments, this.getViewModel().get('renderer'))
        let me = this,
            renderer = this.getViewModel().get('renderer');

        if (renderer.length == 1) {
            me.openViewRenderer(renderer[0]);
        } else {
        }
        // window.open('./'+typ+'/view_blg_list_'+me.getViewModel().get('record').get('tabellenzusatz') +'/report_2025_content/3
    },

    openViewRenderer: function (renderer) {
        let me = this,
            typ = renderer.useremote ? 'remote/pdf' : 'pugreportpdf';
        window.open('./' + typ + '/view_blg_list_' + me.getViewModel().get('record').get('tabellenzusatz') + '/' + renderer.pug_template + '/' + me.getViewModel().get('record').get('id'), '_blank');

    },


    reloadDsReport: function (id) {
        const dsPanel = this.getView().getDsPanel();
        if (!dsPanel || dsPanel.destroyed) return;
        const list = dsPanel.getComponent('list');
        list.getStore().load({
            callback: function (records, operation, successful) {
                if (!successful || list.destroyed) return;
                const record = records.find(item => String(item.get('id')) === String(id));
                if (record) list.getSelectionModel().select(record);
            }
        });
    },

    reject: function () {
        this.rejectRecord(this.getViewModel().get('record'));
    },

    rejectRecord: function (record) {
        const view = this.getView();
        const id = record?.get('id');
        const type = record?.get('tabellenzusatz');
        if (!(id > 0) || !type) {
            Ext.Msg.alert('Stornierung nicht möglich', 'Bitte wählen Sie einen gespeicherten Beleg aus.');
            return;
        }
        Ext.Msg.show({
            title: 'Stornieren?',
            message: 'Möchten Sie diesen Beleg wirklich stornieren?',
            buttons: Ext.Msg.YESNOCANCEL,
            icon: Ext.Msg.QUESTION,
            fn: async (btn) => {
                if (btn !== 'yes' || view.destroyed) return;
                let report;
                try {
                    const response = await fetch('./rejectreport/' + encodeURIComponent(type) + '/' + encodeURIComponent(id));
                    report = await response.json();
                } catch (error) {
                    console.error('Stornierung fehlgeschlagen:', error);
                    Ext.Msg.alert('Stornierung nicht möglich', 'Das Ergebnis der Stornierung konnte nicht ermittelt werden.');
                    return;
                }
                if (!report.success) {
                    Ext.Msg.alert('Stornierung nicht möglich', Ext.String.htmlEncode(report.msg || 'Der Beleg konnte nicht storniert werden.'));
                    return;
                }
                if (view.destroyed) return;
                if (view.getDsPanel()) {
                    this.reloadDsReport(report.data.id);
                } else if (this.getViewModel().get('record') === record) {
                    record.set('id', report.data.id);
                    this.reportData(type, report.data.id);
                }
            }
        });
    },
    pay: function () {
        Ext.getApplication().redirectTo('payreport/' + this.getViewModel().get('record').get('tabellenzusatz') + '/' + this.getViewModel().get('record').get('id'));
    },


    onDropGrid: function () {
        this.numberRows();
    },

    numberRows: function () {
        var i,
            grid = this.getView(),
            model = this.getViewModel(),
            store = this.positionsList.getStore(),
            records = store.getRange(),
            min = Number.POSITIVE_INFINITY,
            fld_name = 'position';
        if (!Ext.isEmpty(fld_name)) {
            //vc.getView().getComponent('list').getStore().getRange();


            for (i = 0; i < records.length; i++) {
                min = Math.min(min, records[i].get(fld_name));
            }
            min = 0;

            for (i = 0; i < records.length; i++) {
                console.log('onDropGrid', records[i], fld_name, min + i);
                records[i].set(fld_name, min + i);
            }
        }
    },
});