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
        $connection->query('INSERT INTO blg_hdr_invoice (id) VALUES (10), (11), (20)');
        $connection->query("INSERT INTO blg_rejected_invoice VALUES ('invoice', 10, 20)");
        $connection->query("CREATE PROCEDURE getReport(IN suffix VARCHAR(20), IN report_id BIGINT, OUT report JSON)
            SET report = JSON_OBJECT('id', report_id, 'positions', JSON_ARRAY(), 'texts', JSON_ARRAY())");
        $connection->query("CREATE PROCEDURE setReport(IN suffix VARCHAR(20), IN report JSON, OUT saved JSON)
            BEGIN
                INSERT INTO blg_hdr_invoice () VALUES ();
                SET saved = JSON_OBJECT('id', LAST_INSERT_ID(), 'positions', JSON_ARRAY());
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
        if ((int) $destination !== $report['id'] ||
            (int) $connection->query('SELECT COUNT(*) FROM blg_hdr_invoice')->fetch_column() !== 4) {
            throw new RuntimeException('Expected exactly one new cancellation linked to report 11.');
        }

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
