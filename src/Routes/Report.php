<?php

namespace Tualo\Office\Report\Routes;

use DateTime;
use Exception;
use Tualo\Office\Basic\TualoApplication as App;
use Tualo\Office\Basic\Route;
use Tualo\Office\Basic\IRoute;
use Tualo\Office\Report\Report as R;
use Tualo\Office\DS\DSReadRoute;
use Tualo\Office\DS\DSTable;


class Report extends \Tualo\Office\Basic\RouteWrapper
{
    public static function register()
    {
        Route::add('/report/(?P<type>\w+)/(?P<id>[\w\-]+)', function ($matches) {
            $db = App::get('session')->getDB();
            $type = $matches['type'];
            try {

                $postdata = json_decode(file_get_contents("php://input"), true);
                $db->direct('set @currentRequest = {postdata}', ['postdata' => json_encode($postdata)]);

                $data = R::get($type, $matches['id']);


                if (is_null($data)) throw new \Exception('Report not found');
                if ($matches['id'] < 0) {
                    if (!isset($data['id'])) {
                        $data['id'] = $matches['id'];
                    }

                    if (!(isset($postdata['bezugsnummer'])) && (isset($postdata['kundennummer']))) {
                        $postdata['bezugsnummer'] = $postdata['kundennummer'];
                    }
                    if (
                        ($data['referencenr'] == 0 || $data['referencenr'] == '')
                        && (isset($postdata['bezugsnummer']))
                    ) {
                        $data['referencenr'] = $postdata['bezugsnummer'];
                    }

                    $postdata['zahlungsziel'] = 8;
                    if (
                        (isset($postdata['zahlungsziel']) && $postdata['zahlungsziel'] != '')
                    ) {
                        $data['payuntildate'] = (new DateTime())->modify('+' . $postdata['zahlungsziel'] . ' day')->format('Y-m-d');
                    }
                }
                if (count($data['texts']) == 0) {
                    try {
                        $data['texts'] = $db->direct('
                        select 
                            t.txt,t.zahlart,blg_config.tabellenzusatz,\'head\' type 
                        from 
                            blg_config_headtext t join blg_config on t.belegid = blg_config.id
                            and blg_config.tabellenzusatz = {type}
                            and zahlart = {zahlart}
                        union 

                        select 
                            t.txt,t.zahlart,blg_config.tabellenzusatz,\'foot\' type 
                        from 
                            blg_config_foottext t join blg_config on t.belegid = blg_config.id
                            and blg_config.tabellenzusatz = {type}
                            and zahlart = {zahlart}
                        ', ['type' => $type, 'id' => $matches['id'], 'zahlart' => '*']);
                    } catch (Exception $e) {
                        App::result('msg', $e->getMessage());
                    }
                }


                App::result('data', $data);

                App::result('success', true);
            } catch (Exception $e) {
                App::result('last_sql', $db->last_sql);
                App::result('msg', $e->getMessage());
            }
            Route::$finished = true;
            App::contenttype('application/json');
        }, ['get', 'post'], true);

        Route::add('/rejectreport/(?P<type>\w+)/(?P<id>[\w\-]+)', function ($matches) {
            try {
                $db = App::get('session')->getDB();
                Route::$finished = true;
                App::contenttype('application/json');
                App::result('s', 1);
                $report = R::reject($matches['type'], $matches['id']);
                App::result('s', 2);
                if (is_null($report)) throw new \Exception('Report not found');
                App::result('s', 3);
                $db->direct('call recalculateHeader({type},{id})', [
                    'type' => $matches['type'],
                    'id' => $report['id']
                ]);
                App::result('s', 4);
                $report = R::get($matches['type'], $report['id']);
                App::result('s', 5);

                App::result('data', $report);
                App::result('success', true);
            } catch (Exception $e) {
                App::result('success', false);
                App::result('msg', $e->getMessage());
            }
        }, ['get'], true);

        Route::add('/report/(?P<type>\w+)/(?P<id>[\w\-]+)', function ($matches) {
            $db = App::get('session')->getDB();
            $type = $matches['type'];
            try {
                $db->direct('start transaction');

                $report = json_decode(file_get_contents('php://input'), true);

                if (is_null($report)) throw new \Exception('Report not readable');

                if (isset($report['__id'])) {
                    $report['__clientid'] = $report['__id'];
                    unset($report['__id']);
                }

                if (isset($report['id']) && $report['id'] == 0) unset($report['id']);
                if (!isset($report['bookingdate']) || $report['bookingdate'] == '') $report['bookingdate'] = (new DateTime())->format('Y-m-d');
                if (!isset($report['date']) || $report['date'] == '') $report['date'] = (new DateTime())->format('Y-m-d');
                if (!isset($report['payuntildate']) || $report['payuntildate'] == '') $report['payuntildate'] = (new DateTime())->format('Y-m-d');
                if (!isset($report['service_period_stop']) || $report['service_period_stop'] == '') $report['service_period_stop'] = (new DateTime())->format('Y-m-d');
                if (!isset($report['service_period_start']) || $report['service_period_start'] == '') $report['service_period_start'] = (new DateTime())->format('Y-m-d');

                if (!isset($report['_in_warehouse']) || $report['_in_warehouse'] == '') $report['_in_warehouse'] = 0;
                if (!isset($report['warehouse']) || $report['warehouse'] == '') $report['warehouse'] = 0;
                if (!isset($report['order_id']) || $report['order_id'] == '') $report['order_id'] = '';
                if (!isset($report['time']) || $report['time'] == '') $report['time'] = (new DateTime())->format('H:i:s');

                $report_positions = [];

                $is_new_report = false;
                if (!isset($report['id']) || $report['id'] < 0) {
                    $is_new_report = true;
                    if ((isset($report['id'])) && ($report['id'] < 0)) {
                        unset($report['id']);
                    }

                    if ((isset($report['belegnummer'])) && ($report['belegnummer'] < 0)) {
                        unset($report['belegnummer']);
                    }
                }
                foreach ($report['positions'] as $k => $v) {
                    if (isset($v['article']) && $v['article'] != '') {
                        if ($is_new_report) {
                            unset($v['id']);

                            unset($v['reportnr']);
                            unset($v['beleg']); // old system
                        }
                        $v['reportid'] = $report['id'];
                        $report_positions[] = $v;
                    }
                }
                $report['positions'] = $report_positions;

                App::result('report', $report);
                $db->direct('set @report={report}', [
                    'report' => json_encode($report, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE)
                ]);
                $db->direct('call setReport({type},@report,@result)', [
                    'type' => $matches['type'],
                    'report' => json_encode($report, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE)
                ]);
                App::result('mr', $db->moreResults());
                $data = json_decode($db->singleValue('select @result report', [], 'report'), true);
                App::result('data', $data);
                App::result('success', true);


                $db->direct('commit');
            } catch (Exception $e) {
                $db->direct('rollback');
                App::result('mr', $db->moreResults());
                App::result('last_sql', $db->last_sql);
                App::result('msg', $e->getMessage());
            }
            Route::$finished = true;
            App::contenttype('application/json');
        }, ['put'], true);


        Route::add('/payreport/(?P<type>\w+)/(?P<id>[\w\-]+)', function ($matches) {
            $db = App::get('session')->getDB();
            $type = $matches['type'];
            try {
                $db->direct('start transaction');

                $input = json_decode(file_get_contents('php://input'), true);
                if (is_null($input)) throw new \Exception('input not readable');
                if (!isset($input['value']) || $input['value'] == '') throw new \Exception('value not readable');
                if (!isset($input['date']) || $input['date'] == '') throw new \Exception('date not readable');
                if (!isset($input['type']) || $input['type'] == '') throw new \Exception('type not readable');


                App::result('data', R::addPayment($matches['type'], $matches['id'], $input['value'], $input['date'], $input['type']));
                App::result('success', true);


                $db->direct('commit');
            } catch (Exception $e) {
                $db->direct('rollback');
                App::result('mr', $db->moreResults());
                App::result('last_sql', $db->last_sql);
                App::result('msg', $e->getMessage());
            }
            Route::$finished = true;
            App::contenttype('application/json');
        }, ['put'], true);

        Route::add('/reducereport/(?P<type>\w+)/(?P<id>[\w\-]+)', function ($matches) {
            $db = App::get('session')->getDB();
            $type = $matches['type'];
            try {
                $db->direct('start transaction');

                $input = json_decode(file_get_contents('php://input'), true);
                if (is_null($input)) throw new \Exception('input not readable');
                if (!isset($input['value']) || $input['value'] == '') throw new \Exception('value not readable');
                if (!isset($input['name']) || isset($input['type']))  $input['name'] = $input['type'];

                if (!isset($input['name']) || $input['name'] == '') throw new \Exception('name not readable');
                if (!isset($input['note']) || $input['note'] == '') throw new \Exception('note not readable');


                App::result('data', R::addReduction(
                    $matches['type'],
                    $matches['id'],
                    $input['value'],
                    $input['name'],
                    $input['note']
                ));
                R::recalculateHeader($matches['type'], $matches['id']);
                App::result('success', true);


                $db->direct('commit');
            } catch (Exception $e) {
                $db->direct('rollback');
                App::result('mr', $db->moreResults());
                App::result('last_sql', $db->last_sql);
                App::result('msg', $e->getMessage());
            }
            Route::$finished = true;
            App::contenttype('application/json');
        }, ['put'], true);
    }
};
