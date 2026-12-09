-- Seed dummy (MySQL) — BUKAN data pribadi. Password di bawah HARUS diganti hash bcrypt-nya
-- sebelum dipakai sungguhan; untuk demo aplikasi SQLite, akun dibuat otomatis oleh backend/src/db.js.
-- Akun demo aplikasi: warga@demo.id / collector1@demo.id / admin@demo.id  (password: demo1234, PIN warga: 123456)
USE sampahku;

INSERT INTO commodities (parent_id, name, category, benchmark_price_per_kg, icon) VALUES
(NULL,'Semua Kategori','root',0,'♻️');
-- id=1 adalah root pada seed manual ini; anak diatur dengan parent_id berikut.
INSERT INTO commodities (parent_id, name, category, benchmark_price_per_kg, icon) VALUES
(1,'Plastik','kategori',0,'🧴'), (1,'Logam','kategori',0,'🔩'),
(1,'Kertas','kategori',0,'📄'), (1,'Elektronik','kategori',0,'📺'), (1,'Minyak Jelantah','kategori',0,'🫙');
INSERT INTO commodities (parent_id, name, category, benchmark_price_per_kg, icon) VALUES
(2,'PET','subkategori',0,'🥤'), (2,'HDPE','subkategori',0,'🧴'),
(3,'Besi','subkategori',0,'⛓️'), (3,'Aluminium','subkategori',0,'🥫'),
(4,'Kardus','subkategori',0,'📦');
INSERT INTO commodities (parent_id, name, category, benchmark_price_per_kg, icon) VALUES
(7,'Botol PET Bening','komoditas',4500,'🍾'), (7,'Botol PET Berwarna','komoditas',3000,'🥤'),
(8,'Jerigen HDPE','komoditas',3500,'🛢️'), (2,'Plastik Campuran','komoditas',2000,'♻️'),
(9,'Besi Bekas','komoditas',6000,'🔩'), (10,'Aluminium','komoditas',12000,'🥫'),
(3,'Tembaga','komoditas',65000,'🟠'), (11,'Kardus','komoditas',2500,'📦'),
(4,'Kertas HVS','komoditas',3500,'📄'), (5,'HP Bekas','komoditas',15000,'📱'),
(6,'Minyak Jelantah','komoditas',7000,'🫙');

INSERT INTO regions (parent_id, name, level) VALUES
(NULL,'Jawa Timur','provinsi'), (1,'Surabaya','kota'), (2,'Gubeng','kecamatan'),
(3,'Airlangga','kelurahan'), (3,'Mojo','kelurahan'), (2,'Sukolilo','kecamatan'),
(6,'Kejawan Putih Tambak','kelurahan');

INSERT INTO graph_nodes (id,label,x,y) VALUES
('home','Rumah Warga',12,72),('j1','Simpang A',34,55),('j2','Simpang B',56,44),('j3','Simpang C',30,24),
('depo1','Depo Berkah Plastik',78,18),('depo2','Depo Logam Jaya',84,62),
('depo3','Depo Kertas Makmur',58,84),('depo4','Depo Jelantah Bu Rina',16,14);
INSERT INTO graph_edges (from_id,to_id,weight) VALUES
('home','j1',1.2),('j1','home',1.2),('j1','j2',1.5),('j2','j1',1.5),('j2','depo1',1.1),('depo1','j2',1.1),
('j2','depo2',1.8),('depo2','j2',1.8),('j2','depo3',1.6),('depo3','j2',1.6),('j1','depo3',2.2),('depo3','j1',2.2),
('home','j3',1.4),('j3','home',1.4),('j3','depo4',0.9),('depo4','j3',0.9),('j3','j2',2.0),('j2','j3',2.0),
('depo1','depo2',2.4),('depo2','depo1',2.4),('depo4','j1',2.6),('j1','depo4',2.6);
-- Harga per depo, user & akun demo dibuat oleh seed aplikasi SQLite (backend/src/db.js).
