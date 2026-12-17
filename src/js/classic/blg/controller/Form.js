Ext.Loader.setPath('Tualo.report.lazy', './jsreport');
Ext.Loader.setPath('Tualo.report.data.field', './jsreport');

Ext.define('Tualo.report.controller.Form', {
    extend: 'Ext.app.ViewController',
    alias: 'controller.report_panel',

    setDsPanel: function (panel, toolbar) {
        if (this.dsPanel === panel) return;
        this.dsPanel = panel;
        this.myPanel?.setDsPanel(panel);
        toolbar?.getComponent('minus')?.setTooltip('Beleg stornieren');
        this.mon(panel, {
            beforesave: this.onDsSave,
            beforedelete: this.onDsDelete,
            recordselect: this.onDsRecordSelect,
            scope: this
        });
        this.mon(this.getView(), {
            expand: this.syncDsSaveAction,
            collapse: this.syncDsSaveAction,
            show: this.syncDsSaveAction,
            hide: this.syncDsSaveAction,
            scope: this
        });
        this.dsWriteBinding = panel.getViewModel().bind('{canWrite}', this.syncDsSaveAction, this);
        this.syncDsSaveAction();
    },

    destroy: function () {
        Ext.destroy(this.dsWriteBinding);
        this.releaseDsSaveAction();
        this.callParent(arguments);
    },

    isActiveDsForm: function () {
        const view = this.getView();
        return view.rendered && !view.getCollapsed() && view.isVisible(true);
    },

    syncDsSaveAction: function () {
        if (!this.dsPanel || !this.isActiveDsForm()) {
            this.releaseDsSaveAction();
            return;
        }
        const model = this.dsPanel.getViewModel();
        this.dsPanel.embeddedToolbarOwner = this;
        const ready = this.getViewModel().get('record') && this.myPanel?.getController().isReportReady();
        model.set('embeddedToolbarActions', {
            save: !model.get('canWrite') ? 'hidden' : ready ? 'ready' : 'disabled'
        });
    },

    releaseDsSaveAction: function () {
        const panel = this.dsPanel;
        if (panel?.embeddedToolbarOwner === this) {
            delete panel.embeddedToolbarOwner;
            if (!panel.destroying && !panel.destroyed) panel.getViewModel().set('embeddedToolbarActions', null);
        }
    },

    onDsRecordSelect: function (record) {
        if (!record) this.loadRecord(null);
    },

    onDsSave: function (record) {
        if (!this.isActiveDsForm()) return;
        if (record && record === this.getViewModel().get('record') &&
            this.dsPanel.getViewModel().get('canWrite') && this.myPanel?.getController().isReportReady()) {
            this.myPanel.getController().save();
        }
        return false;
    },

    onDsDelete: function (selection) {
        const record = selection[0];
        if (selection.length !== 1 || record.phantom || !(record.get('id') > 0) || !record.get('tabellenzusatz')) {
            Ext.Msg.alert('Stornierung nicht möglich', 'Bitte wählen Sie genau einen gespeicherten Beleg aus.');
        } else {
            this.getReportPanel().getController().rejectRecord(record);
        }
        return false;
    },

    getReportPanel: function () {
        if (!this.myPanel) {
            this.myPanel = Ext.create('Tualo.report.lazy.ReportPanel', {
                dsPanel: this.dsPanel,
                listeners: {
                    report_loading: this.syncDsSaveAction,
                    report_ready: this.syncDsSaveAction,
                    scope: this
                }
            });
            this.getView().add(this.myPanel);
        }
        return this.myPanel;
    },

    loadRecord: function (record) {
        this.getViewModel().set('record', record);
        if (record) {
            const model = this.dsPanel?.getViewModel();
            model?.set('isModified', false);
            model?.set('isNew', false);
            this.getReportPanel().loadRecord(record);
        }
        this.syncDsSaveAction();
    }
});