<?php
require_once __DIR__ . '/../config/db/db.php';

/**
 * Generic CRUD repository.
 *
 * Every table gets its own instance below (see TableRegistry.php) with an
 * explicit primary key and column whitelist, so no user input ever controls
 * a column/table name directly — only bound values go into the query.
 */
class CrudRepository
{
    private PDO $pdo;
    private string $table;
    private string $primaryKey;
    private array $allowedColumns;

    public function __construct(string $table, string $primaryKey, array $allowedColumns)
    {
        $this->pdo = getDbConnection();
        $this->table = $table;
        $this->primaryKey = $primaryKey;
        $this->allowedColumns = $allowedColumns;
    }

    /** Keep only whitelisted keys, drop anything not defined for this table. */
    private function filterColumns(array $data): array
    {
        return array_intersect_key($data, array_flip($this->allowedColumns));
    }

    /** CREATE — returns the new row's primary key. */
    public function create(array $data): int
    {
        $data = $this->filterColumns($data);
        if (empty($data)) {
            throw new InvalidArgumentException('No valid columns provided for insert into ' . $this->table);
        }

        $columns = array_keys($data);
        $placeholders = array_map(fn($c) => ":$c", $columns);

        $sql = sprintf(
            'INSERT INTO %s (%s) VALUES (%s)',
            $this->table,
            implode(', ', $columns),
            implode(', ', $placeholders)
        );

        $stmt = $this->pdo->prepare($sql);
        $stmt->execute($data);

        return (int) $this->pdo->lastInsertId();
    }

    /** READ (single row) — returns null if not found. */
    public function find(int $id): ?array
    {
        $stmt = $this->pdo->prepare(
            "SELECT * FROM {$this->table} WHERE {$this->primaryKey} = :id"
        );
        $stmt->execute(['id' => $id]);
        $row = $stmt->fetch();
        return $row ?: null;
    }

    /**
     * READ (multiple rows) with simple equality filters, pagination, and optional ordering.
     * $filters = ['course_id' => 3, 'status' => 'active']
     */
    public function all(array $filters = [], int $limit = 100, int $offset = 0, ?string $orderBy = null): array
    {
        $filters = $this->filterColumns($filters);

        $sql = "SELECT * FROM {$this->table}";
        if (!empty($filters)) {
            $clauses = array_map(fn($c) => "$c = :$c", array_keys($filters));
            $sql .= ' WHERE ' . implode(' AND ', $clauses);
        }
        if ($orderBy && in_array(preg_replace('/\s+(ASC|DESC)$/i', '', $orderBy), $this->allowedColumns, true)) {
            $sql .= " ORDER BY $orderBy";
        }
        $sql .= ' LIMIT :limit OFFSET :offset';

        $stmt = $this->pdo->prepare($sql);
        foreach ($filters as $col => $val) {
            $stmt->bindValue(":$col", $val);
        }
        $stmt->bindValue(':limit', max(1, $limit), PDO::PARAM_INT);
        $stmt->bindValue(':offset', max(0, $offset), PDO::PARAM_INT);
        $stmt->execute();

        return $stmt->fetchAll();
    }

    /** UPDATE — returns true if a row was actually changed. */
    public function update(int $id, array $data): bool
    {
        $data = $this->filterColumns($data);
        if (empty($data)) {
            return false;
        }

        $setClauses = array_map(fn($c) => "$c = :$c", array_keys($data));
        $sql = sprintf(
            'UPDATE %s SET %s WHERE %s = :id',
            $this->table,
            implode(', ', $setClauses),
            $this->primaryKey
        );

        $stmt = $this->pdo->prepare($sql);
        $data['id'] = $id;
        $stmt->execute($data);

        return $stmt->rowCount() > 0;
    }

    /** DELETE — returns true if a row was actually removed. */
    public function delete(int $id): bool
    {
        $stmt = $this->pdo->prepare(
            "DELETE FROM {$this->table} WHERE {$this->primaryKey} = :id"
        );
        $stmt->execute(['id' => $id]);
        return $stmt->rowCount() > 0;
    }

    /** COUNT rows matching optional filters (useful for pagination UI). */
    public function count(array $filters = []): int
    {
        $filters = $this->filterColumns($filters);
        $sql = "SELECT COUNT(*) AS c FROM {$this->table}";
        if (!empty($filters)) {
            $clauses = array_map(fn($c) => "$c = :$c", array_keys($filters));
            $sql .= ' WHERE ' . implode(' AND ', $clauses);
        }
        $stmt = $this->pdo->prepare($sql);
        $stmt->execute($filters);
        return (int) $stmt->fetch()['c'];
    }
}
