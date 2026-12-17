<?php

namespace Tualo\Office\Basic {
    class TualoApplication
    {
        public static object $session;

        public static function get(string $key): object
        {
            return self::$session;
        }

        public static function result(string $key, mixed $value): void {}
        public static function setDatabaseRequestParameter(array $parameters): void {}
    }
}

namespace {
    use Tualo\Office\Basic\MYSQL\Database_mysql;
    use Tualo\Office\Basic\TualoApplication;
    use Tualo\Office\Report\Report;

    $bsc = getenv('REPORT_TEST_BSC_SRC') ?: __DIR__ . '/../../bsc/src';
    spl_autoload_register(static function (string $class) use ($bsc): void {
        $prefix = 'Tualo\\Office\\Basic\\';
        if (str_starts_with($class, $prefix)) {
            require $bsc . '/' . str_replace('\\', '/', substr($class, strlen($prefix))) . '.php';
        }
    });
    require __DIR__ . '/../src/Report.php';

    $port = filter_var(getenv('REPORT_TEST_PORT'), FILTER_VALIDATE_INT, [
        'options' => ['min_range' => 1, 'max_range' => 65535],
    ]);
    if ($port === false) {
        throw new RuntimeException('REPORT_TEST_PORT must point to a disposable MariaDB on 127.0.0.1.');
    }

    mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);
    $connection = new mysqli('127.0.0.1', 'root', '', '', $port);
    $schema = 'report_reject_test_' . bin2hex(random_bytes(6));
    $connection->query("CREATE DATABASE `$schema`");
    try {
        $connection->select_db($schema);
        $connection->query('CREATE TABLE blg_hdr_invoice (id BIGINT PRIMARY KEY AUTO_INCREMENT) ENGINE=InnoDB');
        $connection->query('CREATE TABLE blg_rejected_invoice (
            tabellenzusatz VARCHAR(255), source BIGINT PRIMARY KEY, destination BIGINT NOT NULL
        ) ENGINE=InnoDB');
        $connection->query('CREATE TABLE blg_pos_invoice (
            id BIGINT PRIMARY KEY AUTO_INCREMENT, beleg BIGINT NOT NULL,
            artikel VARCHAR(255), konto INT NOT NULL,
            anzahl DECIMAL(15,5) NOT NULL, epreis DECIMAL(15,5) NOT NULL,
            netto DECIMAL(15,5) NOT NULL, steuer DECIMAL(15,5) NOT NULL,
            steuersatz DECIMAL(15,5) NOT NULL, brutto DECIMAL(15,5) NOT NULL,
            FOREIGN KEY (beleg) REFERENCES blg_hdr_invoice(id)
        ) ENGINE=InnoDB');
        $connection->query('INSERT INTO blg_hdr_invoice (id) VALUES (10), (11), (20)');
        $connection->query("INSERT INTO blg_rejected_invoice VALUES ('invoice', 10, 20)");
        $connection->query("INSERT INTO blg_pos_invoice (beleg, artikel, konto, anzahl, epreis, netto, steuer, steuersatz, brutto) VALUES
            (11, 'ART', 4000, 1.50001, 12.34567, 18.51863, 3.51854, 19, 22.03717),
            (11, 'ART', 4000, 1.50001, 12.34567, 18.51863, 3.51854, 19, 22.03717),
            (11, NULL, 4000, 0, 25.00001, 0, 0, 0, 0),
            (20, 'ART', 4000, -1.50001, 12.34567, -18.51863, -3.51854, 19, -22.03717)");
        $connection->query("CREATE PROCEDURE getReport(IN suffix VARCHAR(20), IN report_id BIGINT, OUT report JSON)
            BEGIN
                SET @source_id = report_id;
                SET report = JSON_OBJECT('id', report_id, 'positions', JSON_ARRAY(), 'texts', JSON_ARRAY());
            END");
        $connection->query("CREATE PROCEDURE setReport(IN suffix VARCHAR(20), IN report JSON, OUT saved JSON)
            BEGIN
                DECLARE cancellation_id BIGINT;
                INSERT INTO blg_hdr_invoice () VALUES ();
                SET cancellation_id = LAST_INSERT_ID();
                INSERT INTO blg_pos_invoice (beleg, artikel, konto, anzahl, epreis, netto, steuer, steuersatz, brutto)
                SELECT cancellation_id, artikel, konto, -anzahl, epreis, -netto, -steuer, steuersatz, -brutto
                FROM blg_pos_invoice WHERE beleg = @source_id ORDER BY id DESC;
                IF @mismatch = 'fehlend' THEN
                    DELETE FROM blg_pos_invoice WHERE beleg = cancellation_id LIMIT 1;
                END IF;
                IF @mismatch = 'doppelt' THEN
                    INSERT INTO blg_pos_invoice (beleg, artikel, konto, anzahl, epreis, netto, steuer, steuersatz, brutto)
                    SELECT cancellation_id, artikel, konto, -anzahl, epreis, -netto, -steuer, steuersatz, -brutto
                    FROM blg_pos_invoice WHERE beleg = @source_id LIMIT 1;
                END IF;
                UPDATE blg_pos_invoice SET
                    artikel = IF(@mismatch = 'artikel', LOWER(artikel), artikel),
                    konto = konto + IF(@mismatch = 'konto', 1, 0),
                    anzahl = anzahl + IF(@mismatch = 'anzahl', 0.00001, 0),
                    epreis = epreis + IF(@mismatch = 'epreis', 0.00001, 0),
                    netto = netto + IF(@mismatch = 'netto', 0.00001, 0),
                    steuer = steuer + IF(@mismatch = 'steuer', 0.00001, 0),
                    steuersatz = steuersatz + IF(@mismatch = 'steuersatz', 0.00001, 0),
                    brutto = brutto + IF(@mismatch = 'brutto', 0.00001, 0)
                WHERE beleg = cancellation_id;
                SET saved = JSON_OBJECT('id', cancellation_id, 'positions', JSON_ARRAY());
            END");

        $db = new class($connection) extends Database_mysql {
            public function __construct(mysqli $connection)
            {
                $this->mysqli = $connection;
            }
        };
        TualoApplication::$session = new class($db) {
            public function __construct(private Database_mysql $db) {}
            public function getDB(): Database_mysql
            {
                return $this->db;
            }
        };

        $expectBlocked = static function (string $id): void {
            try {
                Report::reject('invoice', $id);
            } catch (RuntimeException $error) {
                if ($error->getMessage() === 'Dieser Beleg wurde bereits storniert.') {
                    return;
                }
                throw $error;
            }
            throw new RuntimeException('Cancellation was not blocked for report ' . $id);
        };
        $expectBlocked('0010');
        if ((int) $connection->query('SELECT COUNT(*) FROM blg_hdr_invoice')->fetch_column() !== 3) {
            throw new RuntimeException('An extra document was created for a previously cancelled report.');
        }

        $other = new mysqli('127.0.0.1', 'root', '', $schema, $port);
        try {
            $other->begin_transaction();
            $other->query('SELECT id FROM blg_hdr_invoice WHERE id = 11 FOR UPDATE');
            $connection->query('SET SESSION innodb_lock_wait_timeout = 1');
            try {
                Report::reject('invoice', '11');
                throw new RuntimeException('Cancellation did not wait for the source row lock.');
            } catch (mysqli_sql_exception $error) {
                if ($error->getCode() !== 1205) {
                    throw $error;
                }
            }
        } finally {
            $other->close();
        }

        $report = Report::reject('invoice', '11');
        $expectBlocked('11');
        $destination = $connection->query('SELECT destination FROM blg_rejected_invoice WHERE source = 11')->fetch_column();
        if ((int) $destination !== (int) $report['id'] ||
            (int) $connection->query('SELECT COUNT(*) FROM blg_hdr_invoice')->fetch_column() !== 4) {
            throw new RuntimeException('Expected exactly one new cancellation linked to report 11.');
        }

        foreach (['artikel', 'konto', 'anzahl', 'epreis', 'netto', 'steuer', 'steuersatz', 'brutto', 'fehlend', 'doppelt'] as $mismatch) {
            $connection->execute_query('SET @mismatch = ?', [$mismatch]);
            try {
                Report::reject('invoice', '20');
                throw new RuntimeException('Cancellation accepted a mismatch: ' . $mismatch);
            } catch (RuntimeException $error) {
                if (!str_contains($error->getMessage(), 'Die Stornopositionen entsprechen nicht exakt dem Original')) {
                    throw $error;
                }
            }
            if ((int) $connection->query('SELECT COUNT(*) FROM blg_hdr_invoice')->fetch_column() !== 4
                || (int) $connection->query('SELECT COUNT(*) FROM blg_pos_invoice')->fetch_column() !== 7
                || (int) $connection->query('SELECT COUNT(*) FROM blg_rejected_invoice WHERE source = 20')->fetch_column() !== 0) {
                throw new RuntimeException('Mismatch left a header, position or link behind: ' . $mismatch);
            }
        }
        $connection->query('SET @mismatch = NULL');

        $connection->query("CREATE TRIGGER reject_test_failure BEFORE INSERT ON blg_rejected_invoice
            FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Test mapping failure'");
        try {
            Report::reject('invoice', '20');
            throw new RuntimeException('A failed mapping did not abort cancellation.');
        } catch (mysqli_sql_exception $error) {
            if ($error->getSqlState() !== '45000') {
                throw $error;
            }
        }
        if ((int) $connection->query('SELECT COUNT(*) FROM blg_hdr_invoice')->fetch_column() !== 4) {
            throw new RuntimeException('A cancellation document remained after the link could not be saved.');
        }
    } finally {
        $connection->query("DROP DATABASE `$schema`");
        $connection->close();
    }

    echo "Cancellation regression tests passed.\n";
}
