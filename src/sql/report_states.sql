create table report_states (
    id integer primary key,
    name varchar(50) not null
);

insert ignore into report_states (id,name) values (0,'unbekannt'),(1,'angenommen'),(2,'abgelehnt'),(3,'zurückgezogen');

alter table report_states 
add if not exists `is_open` tinyint(1) DEFAULT 0;

update report_states set is_open=1 where   id in (1,4);


update blg_hdr_calculation set state=0 where state is null;
update blg_hdr_calculation set state=1 where approved ='Y' and state is null;
update blg_hdr_calculation set state=2 where approved ='N' and state is null;



SET FOREIGN_KEY_CHECKS=0;
INSERT INTO `ds` (`allowform`,`autosave`,`base_store_class`,`cachable`,`class_name`,`combined`,`default_pagesize`,`displayfield`,`existsreal`,`form_on_double_click`,`form_on_double_click_firsttab`,`form_to_panel`,`globalsearch`,`icon`,`listselectionmodel`,`listviewbaseclass`,`list_on_append`,`modelbaseclass`,`phpexporter`,`phpexporterfilename`,`searchany`,`searchfield`,`showactionbtn`,`sortdirection`,`syncable`,`table_name`,`title`,`use_history`,`use_insert_for_update`) VALUES ('1','0','Tualo.DataSets.data.Store','0','ERP','0','1000','name','1','1','1','0','0','fa-solid fa-tags','cellmodel','Tualo.DataSets.ListView','0','Tualo.DataSets.model.Basic','XlsxWriter','report_states {DATE} {TIME}','1','name','1','ASC','0','report_states','Belegstatus','0','0') ON DUPLICATE KEY UPDATE `allowform`=values(`allowform`),`autosave`=values(`autosave`),`base_store_class`=values(`base_store_class`),`cachable`=values(`cachable`),`class_name`=values(`class_name`),`combined`=values(`combined`),`default_pagesize`=values(`default_pagesize`),`displayfield`=values(`displayfield`),`existsreal`=values(`existsreal`),`form_on_double_click`=values(`form_on_double_click`),`form_on_double_click_firsttab`=values(`form_on_double_click_firsttab`),`form_to_panel`=values(`form_to_panel`),`globalsearch`=values(`globalsearch`),`icon`=values(`icon`),`listselectionmodel`=values(`listselectionmodel`),`listviewbaseclass`=values(`listviewbaseclass`),`list_on_append`=values(`list_on_append`),`modelbaseclass`=values(`modelbaseclass`),`phpexporter`=values(`phpexporter`),`phpexporterfilename`=values(`phpexporterfilename`),`searchany`=values(`searchany`),`searchfield`=values(`searchfield`),`showactionbtn`=values(`showactionbtn`),`sortdirection`=values(`sortdirection`),`syncable`=values(`syncable`),`table_name`=values(`table_name`),`title`=values(`title`),`use_history`=values(`use_history`),`use_insert_for_update`=values(`use_insert_for_update`); 
INSERT IGNORE INTO `ds_column` (`character_maximum_length`,`column_key`,`column_name`,`column_type`,`data_type`,`default_max_value`,`default_min_value`,`default_value`,`deferedload`,`existsreal`,`fieldtype`,`is_generated`,`is_nullable`,`is_primary`,`numeric_precision`,`numeric_scale`,`privileges`,`syncable`,`table_name`,`writeable`) VALUES ('0','PRI','id','int(11)','int','0','0','{#serial}','0','1','','NEVER','NO','1','10','0','select,insert,update,references','0','report_states','1') ; 
INSERT IGNORE INTO `ds_column` (`character_maximum_length`,`column_key`,`column_name`,`column_type`,`data_type`,`default_max_value`,`default_min_value`,`deferedload`,`existsreal`,`fieldtype`,`is_generated`,`is_nullable`,`is_primary`,`numeric_precision`,`numeric_scale`,`privileges`,`syncable`,`table_name`,`writeable`) VALUES ('0','','is_open','tinyint(1)','tinyint','0','0','0','1','','NEVER','YES','0','3','0','select,insert,update,references','0','report_states','1') ; 
INSERT IGNORE INTO `ds_column` (`character_maximum_length`,`character_set_name`,`column_key`,`column_name`,`column_type`,`data_type`,`default_max_value`,`default_min_value`,`deferedload`,`existsreal`,`fieldtype`,`is_generated`,`is_nullable`,`is_primary`,`numeric_precision`,`numeric_scale`,`privileges`,`syncable`,`table_name`,`writeable`) VALUES ('50','utf8mb4','','name','varchar(50)','varchar','0','0','0','1','','NEVER','NO','0','0','0','select,insert,update,references','0','report_states','1') ; 
INSERT IGNORE INTO `ds_column_list_label` (`active`,`align`,`column_name`,`config`,`editor`,`filterstore`,`flex`,`formatter`,`grouped`,`hidden`,`label`,`language`,`listfiltertype`,`position`,`renderer`,`summaryrenderer`,`summarytype`,`table_name`,`xtype`) VALUES ('1','left','id','{}','','','1','','0','0','ID','DE','','0','','','','report_states','gridcolumn') ; 
INSERT IGNORE INTO `ds_column_list_label` (`active`,`align`,`column_name`,`config`,`editor`,`filterstore`,`flex`,`formatter`,`grouped`,`hidden`,`label`,`language`,`listfiltertype`,`position`,`renderer`,`summaryrenderer`,`summarytype`,`table_name`,`xtype`) VALUES ('0','start','is_open','{}','','','1','','0','1','is_open','DE','','999','','','','report_states','gridcolumn') ; 
INSERT IGNORE INTO `ds_column_list_label` (`active`,`align`,`column_name`,`config`,`editor`,`filterstore`,`flex`,`formatter`,`grouped`,`hidden`,`label`,`language`,`listfiltertype`,`position`,`renderer`,`summaryrenderer`,`summarytype`,`table_name`,`xtype`) VALUES ('1','left','name','{}','','','1','','0','0','Name','DE','','1','','','','report_states','gridcolumn') ; 
INSERT IGNORE INTO `ds_column_form_label` (`active`,`allowempty`,`column_name`,`fieldgroup`,`field_path`,`flex`,`hidden`,`label`,`language`,`position`,`table_name`,`xtype`) VALUES ('1','0','id','','Allgemein/Angaben','1','0','ID','DE','0','report_states','displayfield') ; 
INSERT IGNORE INTO `ds_column_form_label` (`active`,`allowempty`,`column_name`,`fieldgroup`,`field_path`,`flex`,`hidden`,`label`,`language`,`position`,`table_name`,`xtype`) VALUES ('1','0','is_open','','Allgemein/Angaben','1','0','offen','DE','999','report_states','checkbox') ; 
INSERT IGNORE INTO `ds_column_form_label` (`active`,`allowempty`,`column_name`,`fieldgroup`,`field_path`,`flex`,`hidden`,`label`,`language`,`position`,`table_name`,`xtype`) VALUES ('1','0','name','','Allgemein/Angaben','1','0','Name','DE','1','report_states','textfield') ; 
INSERT IGNORE INTO `ds_dropdownfields` (`additional_config`,`displayfield`,`idfield`,`name`,`table_name`) VALUES ('{}','name','id','id','report_states') ; 
INSERT IGNORE INTO `ds_access` (`append`,`delete`,`read`,`role`,`table_name`,`write`) VALUES ('0','0','1','_default_','report_states','0') ; 
INSERT IGNORE INTO `ds_access` (`append`,`delete`,`read`,`role`,`table_name`,`write`) VALUES ('1','1','0','administration','report_states','1') ; 
REPLACE INTO `docsystem_ds` (`table_name`) VALUES ('report_states') ; 
SET FOREIGN_KEY_CHECKS=1;