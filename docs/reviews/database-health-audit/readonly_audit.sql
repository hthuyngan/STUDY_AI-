/*
  StudyAIDb read-only health audit.
  Run manually with sqlcmd against the intended local SQL Server instance.
  Contains only SELECT and DBCC CHECKCONSTRAINTS (read-only validation).
  No credentials, user-identifying values, or content payloads are selected.
*/
SET NOCOUNT ON;
SET LOCK_TIMEOUT 5000;
SET TRANSACTION ISOLATION LEVEL READ COMMITTED;

SELECT N'SERVER' AS Section,
       CONVERT(nvarchar(128), SERVERPROPERTY('ServerName')) AS ServerName,
       CONVERT(nvarchar(128), SERVERPROPERTY('ProductVersion')) AS ProductVersion,
       CONVERT(nvarchar(128), SERVERPROPERTY('Edition')) AS Edition;
SELECT N'DATABASE' AS Section, d.name, d.state_desc, d.recovery_model_desc,
       d.compatibility_level, d.page_verify_option_desc, d.is_read_only,
       CONVERT(decimal(18,2), SUM(CONVERT(bigint, mf.size)) * 8.0 / 1024) AS AllocatedMB
FROM sys.databases d
LEFT JOIN sys.master_files mf ON mf.database_id = d.database_id
WHERE d.database_id = DB_ID()
GROUP BY d.name, d.state_desc, d.recovery_model_desc, d.compatibility_level,
         d.page_verify_option_desc, d.is_read_only;

SELECT N'TABLE_ROWCOUNT_METADATA' AS Section, s.name AS SchemaName, t.name AS TableName,
       SUM(CASE WHEN p.index_id IN (0,1) THEN p.rows ELSE 0 END) AS ApproxRows
FROM sys.tables t JOIN sys.schemas s ON s.schema_id=t.schema_id
LEFT JOIN sys.partitions p ON p.object_id=t.object_id
GROUP BY s.name,t.name ORDER BY s.name,t.name;

SELECT N'FOREIGN_KEY' AS Section, s.name AS SchemaName, t.name AS TableName,
       fk.name AS ConstraintName, fk.is_disabled, fk.is_not_trusted,
       OBJECT_NAME(fk.referenced_object_id) AS ReferencedTable
FROM sys.foreign_keys fk JOIN sys.tables t ON t.object_id=fk.parent_object_id
JOIN sys.schemas s ON s.schema_id=t.schema_id ORDER BY s.name,t.name,fk.name;

SELECT N'CHECK_CONSTRAINT' AS Section, s.name AS SchemaName, t.name AS TableName,
       cc.name AS ConstraintName, cc.is_disabled, cc.is_not_trusted
FROM sys.check_constraints cc JOIN sys.tables t ON t.object_id=cc.parent_object_id
JOIN sys.schemas s ON s.schema_id=t.schema_id ORDER BY s.name,t.name,cc.name;

SELECT N'KEY_CONSTRAINT' AS Section, s.name AS SchemaName, t.name AS TableName,
       kc.name AS ConstraintName, kc.type_desc
FROM sys.key_constraints kc JOIN sys.tables t ON t.object_id=kc.parent_object_id
JOIN sys.schemas s ON s.schema_id=t.schema_id ORDER BY s.name,t.name,kc.type_desc;

SELECT N'INDEX_SUMMARY' AS Section, s.name AS SchemaName, t.name AS TableName,
       i.name AS IndexName, i.type_desc, i.is_unique, i.is_primary_key,
       i.is_disabled, i.has_filter, i.filter_definition
FROM sys.indexes i JOIN sys.tables t ON t.object_id=i.object_id
JOIN sys.schemas s ON s.schema_id=t.schema_id
WHERE i.index_id>0 ORDER BY s.name,t.name,i.index_id;

SELECT N'MIGRATION_TABLE' AS Section, s.name AS SchemaName, t.name AS TableName
FROM sys.tables t JOIN sys.schemas s ON s.schema_id=t.schema_id
WHERE t.name LIKE N'%Migration%' OR t.name LIKE N'%History%'
ORDER BY s.name,t.name;

SELECT N'SPACE_BY_FILE' AS Section, name AS LogicalFileName, type_desc,
       CONVERT(decimal(18,2), size*8.0/1024) AS AllocatedMB,
       CASE WHEN max_size=-1 THEN N'UNLIMITED' ELSE CONVERT(nvarchar(40), CONVERT(decimal(18,2),max_size*8.0/1024)) END AS MaxSizeMB,
       growth, is_percent_growth
FROM sys.database_files ORDER BY file_id;

DBCC CHECKCONSTRAINTS WITH NO_INFOMSGS;
