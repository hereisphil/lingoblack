-- Notes saved before the API kept them to plain text get the same cleaning, once (#399):
-- a line end becomes a line feed, and each other control character goes, except tab.
-- A note left with nothing in it stays as a row, marked empty.
-- U+0000 first, a byte at a time: SQLite's text functions stop reading at one.
UPDATE `feedback` SET
  `message` = coalesce(nullif((
    WITH RECURSIVE r(b) AS (
      SELECT CAST(`message` AS BLOB)
      UNION ALL
      SELECT CAST(substr(b, 1, instr(b, X'00') - 1) || substr(b, instr(b, X'00') + 1) AS BLOB)
        FROM r WHERE instr(b, X'00') > 0
    )
    SELECT CAST(b AS TEXT) FROM r WHERE instr(b, X'00') = 0
  ), ''), '(empty)'),
  `page` = (
    WITH RECURSIVE r(b) AS (
      SELECT CAST(`page` AS BLOB)
      UNION ALL
      SELECT CAST(substr(b, 1, instr(b, X'00') - 1) || substr(b, instr(b, X'00') + 1) AS BLOB)
        FROM r WHERE instr(b, X'00') > 0
    )
    SELECT CAST(b AS TEXT) FROM r WHERE instr(b, X'00') = 0
  )
WHERE instr(CAST(`message` AS BLOB), X'00') > 0 OR instr(CAST(`page` AS BLOB), X'00') > 0;
--> statement-breakpoint
UPDATE `feedback` SET
  `message` = replace(replace(`message`, char(13, 10), char(10)), char(13), char(10)),
  `page` = replace(replace(`page`, char(13, 10), char(10)), char(13), char(10));
--> statement-breakpoint
UPDATE `feedback` SET
  `message` = coalesce(nullif(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(`message`, char(1), ''), char(2), ''), char(3), ''), char(4), ''), char(5), ''), char(6), ''), char(7), ''), char(8), ''), char(11), ''), char(12), ''), ''), '(empty)'),
  `page` = replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(`page`, char(1), ''), char(2), ''), char(3), ''), char(4), ''), char(5), ''), char(6), ''), char(7), ''), char(8), ''), char(11), ''), char(12), '');
--> statement-breakpoint
UPDATE `feedback` SET
  `message` = coalesce(nullif(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(`message`, char(14), ''), char(15), ''), char(16), ''), char(17), ''), char(18), ''), char(19), ''), char(20), ''), char(21), ''), char(22), ''), char(23), ''), ''), '(empty)'),
  `page` = replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(`page`, char(14), ''), char(15), ''), char(16), ''), char(17), ''), char(18), ''), char(19), ''), char(20), ''), char(21), ''), char(22), ''), char(23), '');
--> statement-breakpoint
UPDATE `feedback` SET
  `message` = coalesce(nullif(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(`message`, char(24), ''), char(25), ''), char(26), ''), char(27), ''), char(28), ''), char(29), ''), char(30), ''), char(31), ''), char(127), ''), char(128), ''), ''), '(empty)'),
  `page` = replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(`page`, char(24), ''), char(25), ''), char(26), ''), char(27), ''), char(28), ''), char(29), ''), char(30), ''), char(31), ''), char(127), ''), char(128), '');
--> statement-breakpoint
UPDATE `feedback` SET
  `message` = coalesce(nullif(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(`message`, char(129), ''), char(130), ''), char(131), ''), char(132), ''), char(133), ''), char(134), ''), char(135), ''), char(136), ''), char(137), ''), char(138), ''), ''), '(empty)'),
  `page` = replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(`page`, char(129), ''), char(130), ''), char(131), ''), char(132), ''), char(133), ''), char(134), ''), char(135), ''), char(136), ''), char(137), ''), char(138), '');
--> statement-breakpoint
UPDATE `feedback` SET
  `message` = coalesce(nullif(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(`message`, char(139), ''), char(140), ''), char(141), ''), char(142), ''), char(143), ''), char(144), ''), char(145), ''), char(146), ''), char(147), ''), char(148), ''), ''), '(empty)'),
  `page` = replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(`page`, char(139), ''), char(140), ''), char(141), ''), char(142), ''), char(143), ''), char(144), ''), char(145), ''), char(146), ''), char(147), ''), char(148), '');
--> statement-breakpoint
UPDATE `feedback` SET
  `message` = coalesce(nullif(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(`message`, char(149), ''), char(150), ''), char(151), ''), char(152), ''), char(153), ''), char(154), ''), char(155), ''), char(156), ''), char(157), ''), char(158), ''), ''), '(empty)'),
  `page` = replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(`page`, char(149), ''), char(150), ''), char(151), ''), char(152), ''), char(153), ''), char(154), ''), char(155), ''), char(156), ''), char(157), ''), char(158), '');
--> statement-breakpoint
UPDATE `feedback` SET
  `message` = coalesce(nullif(replace(`message`, char(159), ''), ''), '(empty)'),
  `page` = replace(`page`, char(159), '');
