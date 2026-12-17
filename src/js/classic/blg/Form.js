Ext.define('Tualo.report.Panel', {
    extend: "Ext.form.Panel",
    alias: [
        'widget.report_panel',
        'widget.dsreport',
        'widget.cmp_belege_report_editorform',
        'widget.cmp_belege_report_editor',
        'widget.cmp_belege_report_editorx'
    ],
    controller: 'report_panel',
    viewModel: {
        type: 'report_panel'
    },
    bind: {
        disabled: "{disabled}"
    },
    config: {
        record: null,
    },
    bodyPadding: 10,
    layout: 'fit',
    items: [

        /*
        
        */
    ],
    afterRender: function () {
        this.callParent(arguments);
        const owner = this.up();
        if (owner?.getComponent?.('form') === this) {
            owner.getController()?.onFormRegister?.(this);
        }
    },
    setDsPanel: function (panel, toolbar) {
        this.getController().setDsPanel(panel, toolbar);
    },
    loadRecord: function (record) {
        this.getController().loadRecord(record);
    }
});


