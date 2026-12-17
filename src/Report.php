<?php

namespace Tualo\Office\Report;

use Tualo\Office\Basic\TualoApplication as App;
use Tualo\Office\Basic\MYSQL\Database_mysql;

class Report
{
    public static function convert(string $type, int $id, string $toType, int $factor = 1): mixed
    {
        $db = App::get('session')->getDB();
        $report = Report::get($type, $id);
        $report['reporttype'] = $toType;
        $report['id'] = -1;


        foreach ($report['positions'] as &$pos) {

            $pos['taxvalue'] = $pos['taxvalue'] * $factor;
            $pos['amount'] = $pos['amount'] * $factor;
            $pos['net'] = $pos['net'] * $factor;
            $pos['gross'] = $pos['gross'] * $factor;

            /*if (isset($pos['zid']) && $pos['zid'] > 0) {
                throw new \Exception('Report contains already converted positions');
            }*/


            $pos['ftype'] = $type; // altes Format sichern
            $pos['fid'] = $pos['id']; // alte ID sichern


            $pos['zzusatz'] = $type; // altes Format sichern
            $pos['zid'] = $pos['id']; // alte ID sichern

            unset($pos['vzusatz']);
            unset($pos['vid']);


            unset($pos['id']);
            unset($pos['reportnr']);
        }

        foreach ($report['texts'] as &$row) {
            $row['typ'] = $row['type']; // altes Format sichern
        }

        App::result('xreport', $report);

        $db->direct('set @report={report}', [
            'report' => json_encode($report)
        ]);
        $db->direct('call setReport({type},@report,@result)', [
            'type' => $toType,
            'report' => json_encode($report)
        ]);

        App::result('mr', $db->moreResults());
        $data = json_decode($db->singleValue('select @result report', [], 'report'), true);

        try {
            foreach ($data['positions'] as $new_pos) {
                if (isset($new_pos['ftype']) && $new_pos['ftype'] == $type) {
                    $db->direct('update blg_pos_' . $toType . ' set zid={zid},zzusatz={zzusatz} where id={fid}', [
                        'fid' => $new_pos['fid'],
                        'zzusatz' => $toType, // neuen Typ sichern
                        'zid' => $new_pos['id'] // neue ID sichern
                    ]);
                }
            }
        } catch (\Exception $e) {
            App::result('error', $e->getMessage());
        }
        return $data;
    }

    public static function reject(
        string $type,
        string $reportnumber
    ): mixed {
        if (!preg_match('/\A[A-Za-z0-9_]+\z/', $type) || !preg_match('/\A[0-9]+\z/', $reportnumber)) {
            throw new \InvalidArgumentException('Ungültige Belegart oder Beleg-ID.');
        }

        $db = App::get('session')->getDB();
        if ((int) $db->singleValue('select @@in_transaction as active', [], 'active') !== 0) {
            throw new \RuntimeException('Die Stornierung benötigt eine eigene Transaktion.');
        }

        $db->execute('start transaction');
        try {
            $source = $db->singleValue('select id from blg_hdr_' . $type . ' where id = {id} for update', [
                'id' => $reportnumber
            ], 'id');
            if ($source === false) {
                throw new \RuntimeException('Der Beleg wurde nicht gefunden.');
            }

            $rejectedTable = 'blg_rejected_' . $type;
            if ($db->singleValue('select source from ' . $rejectedTable . ' where source = {source}', [
                'source' => $source
            ], 'source') !== false) {
                throw new \RuntimeException('Dieser Beleg wurde bereits storniert.');
            }

            $positionTable = 'blg_pos_' . $type;
            $expected = self::cancellationPositions($db, $positionTable, $source, true);
            $report = self::convert($type, $source, $type, -1);
            if (!isset($report['id']) || $report['id'] <= 0 || (string) $report['id'] === (string) $source) {
                throw new \RuntimeException('Es wurde kein gültiger Stornobeleg erzeugt.');
            }
            if ($expected !== self::cancellationPositions($db, $positionTable, $report['id'], false)) {
                throw new \RuntimeException(
                    'Die Stornierung wurde zurückgerollt: Die Stornopositionen entsprechen nicht exakt dem Original. '
                    . 'Geprüft wurden Positionsanzahl, Artikel, Konto, Menge, Einzelpreis, Netto, Steuer, Steuersatz und Brutto.'
                );
            }

            $db->direct('insert into ' . $rejectedTable . ' (tabellenzusatz,source,destination) values ({totype},{source},{destination})', [
                'source'        => $source,
                'destination'   => $report['id'],
                'totype'        => $type
            ]);
            $db->execute('commit');
            return $report;
        } catch (\Throwable $e) {
            $db->execute('rollback');
            throw $e;
        }
    }

    private static function cancellationPositions(Database_mysql $db, string $table, int|string $reportId, bool $reverse): array
    {
        // Negate the stored DECIMALs in SQL to avoid comparing rounded PHP floats.
        $sign = $reverse ? '-' : '';
        $rows = $db->direct("select artikel, konto,
            cast({$sign}anzahl as char) as anzahl, cast(epreis as char) as epreis,
            cast({$sign}netto as char) as netto, cast({$sign}steuer as char) as steuer,
            cast(steuersatz as char) as steuersatz, cast({$sign}brutto as char) as brutto
            from $table where beleg = {id} for update", ['id' => $reportId]);
        if (!is_array($rows)) {
            throw new \RuntimeException('Die Positionen für die Stornoprüfung konnten nicht gelesen werden.');
        }

        $positions = array_map('serialize', $rows);
        sort($positions, SORT_STRING);
        return $positions;
    }

    public static function set(
        string $type,
        array $report
    ): mixed {
        $db = App::get('session')->getDB();
        if (is_null($report)) throw new \Exception('Report not readable');

        if (!isset($report['bookingdate']) || $report['bookingdate'] == '') $report['bookingdate'] = (new \DateTime())->format('Y-m-d');
        if (!isset($report['date']) || $report['date'] == '') $report['date'] = (new \DateTime())->format('Y-m-d');
        if (!isset($report['payuntildate']) || $report['payuntildate'] == '') $report['payuntildate'] = (new \DateTime())->format('Y-m-d');
        if (!isset($report['service_period_stop']) || $report['service_period_stop'] == '') $report['service_period_stop'] = (new \DateTime())->format('Y-m-d');
        if (!isset($report['service_period_start']) || $report['service_period_start'] == '') $report['service_period_start'] = (new \DateTime())->format('Y-m-d');

        if (!isset($report['_in_warehouse']) || $report['_in_warehouse'] == '') $report['_in_warehouse'] = 0;
        if (!isset($report['warehouse']) || $report['warehouse'] == '') $report['warehouse'] = 0;
        if (!isset($report['order_id']) || $report['order_id'] == '') $report['order_id'] = '';
        if (!isset($report['time']) || $report['time'] == '') $report['time'] = (new \DateTime())->format('H:i:s');

        App::result('report', $report);

        $db->direct('set @logger_session_token=uuid()');
        $db->direct('set @report={report}', [
            'report' => json_encode($report)
        ]);
        $db->direct('call setReport({type},@report,@result)', [
            'type' => $type,
            'report' => json_encode($report)
        ]);


        App::result('mr', $db->moreResults());
        $report = json_decode($db->singleValue('select @result report', [], 'report'), true);

        return json_decode($report, true);
    }

    public static function addReduction(
        string $type,
        string $reportnumber,
        float $amount,
        string $name = 'Minderung',
        string $note = ''
    ): int {
        $db = App::get('session')->getDB();

        try {

            $data['betrag'] = $amount;
            $data['belegnummer'] = $reportnumber;
            $data['name'] = $name;
            $data['bemerkung'] = $note;

            $db->execute('start transaction');
            $newID = $db->singleValue('select ifnull(max(id),0)+1 c from blg_min_' . $type . '', [], 'c');
            $data['id'] = $newID;
            $db->direct('insert into blg_min_' . $type . ' (
                id,
                name,
                belegnummer,
                bemerkung,
                betrag
            ) values 
            (
                {id},
                {name},
                {belegnummer},
                {bemerkung},
                {betrag}
            )
            ', $data);
            App::result('xsql', $db->last_sql);
            $db->execute('commit');
            return $newID;
        } catch (\Exception $e) {

            App::result('xmsg', $e->getMessage());
            $db->execute('rollback');
            return -1;
        }
    }

    public static function addPayment(
        string $type,
        string $reportnumber,
        float $amount,
        string $date = '',
        string $paymenttype = 'Überweisung',
    ): int {
        $db = App::get('session')->getDB();

        if ($date == '') $date = date('Y-m-d' . time());
        try {
            $data['datum'] = $date;
            $data['betrag'] = $amount;
            $data['belegnummer'] = $reportnumber;
            $data['art'] = $paymenttype;

            $db->execute('start transaction');
            $newID = $db->singleValue('select ifnull(max(id),0)+1 c from blg_pay_' . $type . '', [], 'c');
            $data['id'] = $newID;
            $db->direct('insert into blg_pay_' . $type . ' (
                id,
                datum,
                belegnummer,
                art,
                betrag
            ) values 
            (
                {id},
                {datum},
                {belegnummer},
                {art},
                {betrag}
            )
            ', $data);
            $db->execute('commit');
            return $newID;
        } catch (\Exception $e) {
            App::result('sql', $db->last_sql);
            App::result('error', $e->getMessage());
            $db->execute('rollback');
            return -1;
        }
    }


    public static function recalculateHeader(string $type, int $id): bool
    {
        $db = App::get('session')->getDB();
        try {
            $db->direct('call recalculateHeader({type},{id})', [
                'type' => $type,
                'id' => $id
            ]);
            return true;
        } catch (\Exception $e) {
            return false;
        }
    }


    public static function setHeader(string $type, int $id, array $data): bool
    {
        $db = App::get('session')->getDB();
        $data['id'] = $id;
        try {
            $columns = array_keys($data);
            $flds = $db->singleValue('select group_concat(concat(column_name,"={",column_name,"}") separator ",") c from  ds_column where table_name="blg_hdr_' . $type . '" and existsreal=1 and column_name in ("' . implode('","', $columns) . '") ', [], 'c');
            $db->direct('update blg_hdr_' . $type . ' set ' . $flds . ' where id = {id}', $data);
            return true;
        } catch (\Exception $e) {
            return false;
        }
    }

    public static function get(string $type, int $id): mixed
    {
        $db = App::get('session')->getDB();
        $db->direct('call `getReport`({type},{id},@o)', [
            'type' => $type,
            'id' => $id
        ]);
        App::result('moreResults',  $db->moreResults());

        $data = json_decode($db->singleValue('select @o report', [], 'report'), true);

        if (is_null($data)) throw new \Exception('Report not found');

        try {
            $fusstextspalten = $db->direct('select * from view_blg_brieffusstextspalten');
            foreach ($fusstextspalten as &$row) {
                $zn = json_decode($row['zeilen'], true);
                $zr = [];
                foreach ($zn as &$z) {
                    if (
                        ($z['buchungskreis_id'] == $data['companycode']) &&
                        ($z['start_am'] <= $data['bookingdate']) &&
                        ($data['bookingdate'] <= $z['ende_am'])
                    ) {
                        $zr[] = $z;
                    }
                }
                $row['zeilen'] = $zr;
            }
            $data['report_footer'] = $fusstextspalten;
        } catch (\Exception $e) {
        }
        try {
            $data['girocode'] = $db->singleValue('select `getGiroCodeText' . $type . '`({id}) c', $data, 'c');
        } catch (\Exception $e) {
        }


        try {
            $data['report_title'] = $db->singleValue('select name from blg_config where tabellenzusatz = {reporttype}', $data, 'name');
        } catch (\Exception $e) {
        }
        try {
            $data['report_taxes'] = $db->direct('select * from view_report_blg_taxes_' . $type . ' where beleg = {id} order by _prio', $data, '');
        } catch (\Exception $e) {
        }
        try {
            $data['report_images'] = [];
        } catch (\Exception $e) {
        }
        try {
            $data['report_images'] = $db->direct('select * from  blg_images_' . $type . ' where beleg = {id}', $data, '');
        } catch (\Exception $e) {
        }

        try {
            $data['layout'] = [
                'positions' => $db->direct('select * from  ds_column_list_label where table_name={type} and active=1 and hidden=0 order by position', [
                    'type' => 'view_report_blg_pos_' . $type
                ], '')
            ];
        } catch (\Exception $e) {
        }

        try {
            App::setDatabaseRequestParameter(['id' => $data['id'] ?? -1]);
            $data['additional_information'] = $db->directSingleHash('select * from view_blg_additional_information_' . $type . ' where id = {id}', [
                'id' => $data['id'] ?? -1
            ], 'key');
        } catch (\Exception $e) {
            $data['additional_information'] = [
                'error' => $e->getMessage()
            ];
        }


        $data['is_rejected'] = false;
        $data['rejected_source'] = 0;
        try {

            $data['rejected_source'] = $db->directSingleHash('select source from blg_rejected_' . $type . ' where destination = {id}', [
                'id' => $data['id'] ?? -1
            ], 'source');
            $data['is_rejected'] = $data['rejected_source'] !== false;
        } catch (\Exception $e) {
        }

        /*
        create or replace view  view_blg_additional_information as 
select
    concat(
        'Ihre Zahlungsbedingungen:  ',
        if(skontotage=0 or skonto=0,'', concat(skontotage,' Tage mit ', skonto ,'% Skonto oder ')),
        zahlungsziel,' Tage netto'
    ) as zahltext
from 
    blg_hdr_calculation h
    join tualo_job j
        on h.jobid = j.id
    join adressen a
   
        on (j.kundennummer,j.kostenstelle) = (a.kundennummer,a.kostenstelle)
    */


        // deprecated!
        if (!isset($data['offen']) && isset($data['open'])) {
            $data['offen'] = $data['open'];
        }
        if (!isset($data['brutto']) && isset($data['gross'])) {
            $data['brutto'] = $data['gross'];
        }

        try {
            $data['sender_address'] = $db->singleValue('select zusatztext from geschaeftsstellen where id={office}', $data, 'zusatztext');
            if ($data['sender_address'] === false) {
                $data['sender_address'] = $db->singleValue('select max(zusatztext) zusatztext from geschaeftsstellen', $data, 'zusatztext');
            }
        } catch (\Exception $e) {
        }


        return $data;
    }
}
