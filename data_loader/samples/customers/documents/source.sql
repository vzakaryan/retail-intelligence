CREATE TABLE events (kind TEXT, body TEXT);
INSERT INTO events VALUES
('product','{"key":"m","labels":{"en":"Milk"}}'),
('product','{"key":"b","labels":{"fallback":"Bread"}}'),
('location','{"key":"W","name":"Central"}'),
('sale','{"key":"R1","shop":{"id":"W"},"ts":"2025-01-01T08:00:00Z","ok":true,"cart":[{"sku":"M","qty":2,"rate":2.5,"due":5},{"sku":"B","qty":1,"rate":1.5,"due":1.5}]}'),
('sale','{"key":"R2","shop":{"id":"W"},"ts":"2025-01-02T08:00:00Z","ok":true,"cart":[{"sku":"B","qty":1,"rate":1.5,"due":1.5}]}'),
('issue','{"id":1,"doc":"R1","sku":"M","site":"W","qty":-2}'),
('issue','{"id":2,"doc":"R1","sku":"B","site":"W","qty":-1}'),
('issue','{"id":3,"doc":"R2","sku":"B","site":"W","qty":-1}');
