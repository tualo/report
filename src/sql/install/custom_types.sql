delimiter ;

insert ignore into custom_types (
    id,
    xtype_long_classic,
    xtype_long_modern,
    extendsxtype_classic,
    extendsxtype_modern,
    name,
    vendor,
    description
)
values (
    'Tualo.report.data.field.SinglePriceByGross',
    'data.field.tualoreportsinglepricebygross',
    'data.field.tualoreportsinglepricebygross',
    'Ext.data.field.Number',
    'Ext.data.field.Number',
    'Tualo.report.data.field.SinglePriceByGross',
    'Tualo',
    'Tualo.report.data.field.SinglePriceByGross'
);


insert ignore into custom_types (
    id,
    xtype_long_classic,
    xtype_long_modern,
    extendsxtype_classic,
    extendsxtype_modern,
    name,
    vendor,
    description
)
values (
    'Tualo.report.data.field.SinglePrice',
    'data.field.tualoreportsingleprice',
    'data.field.tualoreportsingleprice',
    'Ext.data.field.Number',
    'Ext.data.field.Number',
    'Tualo.report.data.field.SinglePrice',
    'Tualo',
    'Tualo.report.data.field.SinglePrice'
);

insert ignore into custom_types (
    id,
    xtype_long_classic,
    xtype_long_modern,
    extendsxtype_classic,
    extendsxtype_modern,
    name,
    vendor,
    description
)
values (
    'Tualo.report.data.field.SinglePriceDiscount',
    'data.field.tualoreportsinglepricediscount',
    'data.field.tualoreportsinglepricediscount',
    'Tualo.report.data.field.SinglePrice',
    'Tualo.report.data.field.SinglePrice',
    'Tualo.report.data.field.SinglePriceDiscount',
    'Tualo',
    'Tualo.report.data.field.SinglePriceDiscount'
);


insert ignore into custom_types (
    id,
    xtype_long_classic,
    xtype_long_modern,
    extendsxtype_classic,
    extendsxtype_modern,
    name,
    vendor,
    description
)
values (
    'Tualo.report.data.field.SingleLanguagesPrice',
    'data.field.tualoreportsinglelanguagesprice',
    'data.field.tualoreportsinglelanguagesprice',
    'Tualo.report.data.field.SinglePrice',
    'Tualo.report.data.field.SinglePrice',
    'Tualo.report.data.field.SingleLanguagesPrice',
    'Tualo',
    'Tualo.report.data.field.SingleLanguagesPrice'
);


insert ignore into custom_types (
    id,
    xtype_long_classic,
    xtype_long_modern,
    extendsxtype_classic,
    extendsxtype_modern,
    name,
    vendor,
    description
)
values (
    'Tualo.report.data.field.Account',
    'data.field.tualoreportaccount',
    'data.field.tualoreportaccount',
    'Ext.data.field.String',
    'Ext.data.field.String',
    'Tualo.report.data.field.Account',
    'Tualo',
    'Tualo.report.data.field.Account'
);



insert ignore into custom_types (
    id,
    xtype_long_classic,
    xtype_long_modern,
    extendsxtype_classic,
    extendsxtype_modern,
    name,
    vendor,
    description
)
values (
    'Tualo.report.data.field.TaxValue',
    'data.field.tualoreporttaxvalue',
    'data.field.tualoreporttaxvalue',
    'Ext.data.field.Number',
    'Ext.data.field.Number',
    'Tualo.report.data.field.TaxValue',
    'Tualo',
    'Tualo.report.data.field.TaxValue'
);


insert ignore into custom_types (
    id,
    xtype_long_classic,
    xtype_long_modern,
    extendsxtype_classic,
    extendsxtype_modern,
    name,
    vendor,
    description
)
values (
    'Tualo.report.data.field.GrossPrice',
    'data.field.tualoreportgrossprice',
    'data.field.tualoreportgrossprice',
    'Ext.data.field.Number',
    'Ext.data.field.Number',
    'Tualo.report.data.field.GrossPrice',
    'Tualo',
    'Tualo.report.data.field.GrossPrice'
);



insert ignore into custom_types (
    id,
    xtype_long_classic,
    xtype_long_modern,
    extendsxtype_classic,
    extendsxtype_modern,
    name,
    vendor,
    description
)
values (
    'Tualo.report.data.field.LanguagesAmount',
    'data.field.tualoreportlanguagesamount',
    'data.field.tualoreportlanguagesamount',
    'Tualo.report.data.field.SinglePrice',
    'Tualo.report.data.field.SinglePrice',
    'Tualo.report.data.field.LanguagesAmount',
    'Tualo',
    'Tualo.report.data.field.LanguagesAmount'
);


insert ignore into custom_types (
    id,
    xtype_long_classic,
    xtype_long_modern,
    extendsxtype_classic,
    extendsxtype_modern,
    name,
    vendor,
    description
)
values (
    'Tualo.report.data.field.NetPrice',
    'data.field.tualoreportnetprice',
    'data.field.tualoreportnetprice',
    'Ext.data.field.Number',
    'Ext.data.field.Number',
    'Tualo.report.data.field.NetPrice',
    'Tualo',
    'Tualo.report.data.field.NetPrice'
);





insert ignore into custom_types (
    id,
    xtype_long_classic,
    xtype_long_modern,
    extendsxtype_classic,
    extendsxtype_modern,
    name,
    vendor,
    description
)
values (
    'Tualo.report.data.field.MarginPrice',
    'data.field.tualo_report_marginprice',
    'data.field.tualo_report_marginprice',
    'Ext.data.field.Number',
    'Ext.data.field.Number',
    'Tualo.report.data.field.MarginPrice',
    'Tualo',
    'Tualo.report.data.field.MarginPrice'
);


insert ignore into custom_types (
    id,
    xtype_long_classic,
    xtype_long_modern,
    extendsxtype_classic,
    extendsxtype_modern,
    name,
    vendor,
    description
)
values (
    'Tualo.report.data.field.MarginTotalPrice',
    'data.field.tualo_report_margintotalprice',
    'data.field.tualo_report_margintotalprice',
    'Ext.data.field.Number',
    'Ext.data.field.Number',
    'Tualo.report.data.field.MarginTotalPrice',
    'Tualo',
    'Tualo.report.data.field.MarginTotalPrice'
);



insert ignore into custom_types (
    id,
    xtype_long_classic,
    xtype_long_modern,
    extendsxtype_classic,
    extendsxtype_modern,
    name,
    vendor,
    description
)
values (
    'Tualo.report.data.field.Date',
    'data.field.tualo_report_date',
    'data.field.tualo_report_date',
    'Ext.data.field.Date',
    'Ext.data.field.Date',
    'Tualo.report.data.field.Date',
    'Tualo',
    'Tualo.report.data.field.Date'
);



insert ignore into custom_types (
    id,
    xtype_long_classic,
    xtype_long_modern,
    extendsxtype_classic,
    extendsxtype_modern,
    name,
    vendor,
    description
)
values (
    'Tualo.report.data.field.TimestampID',
    'data.field.tualo_report_timestampid',
    'data.field.tualo_report_timestampid',
    'Ext.data.field.Number',
    'Ext.data.field.Number',
    'Tualo.report.data.field.TimestampID',
    'Tualo',
    'Tualo.report.data.field.TimestampID'
);




insert ignore into custom_types (
    id,
    xtype_long_classic,
    xtype_long_modern,
    extendsxtype_classic,
    extendsxtype_modern,
    name,
    vendor,
    description
)
values (
    'Tualo.report.data.field.SinglePriceGrossPriceType',
    'data.field.tualo_report_single_price_gross_price_type',
    'data.field.tualo_report_single_price_gross_price_type',
    'Ext.data.field.Number',
    'Ext.data.field.Number',
    'Tualo.report.data.field.SinglePriceGrossPriceType',
    'Tualo',
    'Tualo.report.data.field.SinglePriceGrossPriceType'
);

insert ignore into custom_types (
    id,
    xtype_long_classic,
    xtype_long_modern,
    extendsxtype_classic,
    extendsxtype_modern,
    name,
    vendor,
    description
)
values (
    'Tualo.report.data.field.GrossByPriceType',
    'data.field.tualo_report_gross_by_price_type',
    'data.field.tualo_report_gross_by_price_type',
    'Ext.data.field.Number',
    'Ext.data.field.Number',
    'Tualo.report.data.field.GrossByPriceType',
    'Tualo',
    'Tualo.report.data.field.GrossByPriceType'
);


 
insert ignore into custom_types (
    id,
    xtype_long_classic,
    xtype_long_modern,
    extendsxtype_classic,
    extendsxtype_modern,
    name,
    vendor,
    description
)
values (
    'Tualo.report.data.field.NetByPriceType',
    'data.field.tualo_report_net_by_price_type',
    'data.field.tualo_report_net_by_price_type',
    'Ext.data.field.Number',
    'Ext.data.field.Number',
    'Tualo.report.data.field.NetByPriceType',
    'Tualo',
    'Tualo.report.data.field.NetByPriceType'
);