const express = require('express');
const sql = require('mssql');
const cors = require('cors');
require('dotenv').config();

const app = express();
app.use(express.json());
app.use(cors());

const dbConfig = {
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    server: process.env.DB_SERVER,
    database: process.env.DB_DATABASE,
    options: {
        encrypt: true,
        trustServerCertificate: false
    }
};

app.get('/productos', async (req, res) => {
    try {
        let pool = await sql.connect(dbConfig);
        let result = await pool.request().query("SELECT * FROM productos");
        res.json(result.recordset);
    } catch (err) {
        res.status(500).send(err.message);
    }
});

app.get('/clientes', async (req, res) => {
    try {
        let pool = await sql.connect(dbConfig);
        let result = await pool.request().query("SELECT * FROM clientes");
        res.json(result.recordset);
    } catch (err) {
        res.status(500).send(err.message);
    }
});

app.post('/facturas', async (req, res) => {
    try {
        const { id_cliente, subtotal, iva, total, metodo_pago, numero_cheque, tasa_cambio } = req.body;
        
        // CORREGIDO: cambiado 'config' por 'dbConfig'
        const pool = await sql.connect(dbConfig); 
        const result = await pool.request()
            .input('id_cliente', sql.Int, id_cliente)
            .input('subtotal', sql.Decimal(18, 2), subtotal)
            .input('iva', sql.Decimal(18, 2), iva)
            .input('total', sql.Decimal(18, 2), total)
            .input('metodo_pago', sql.VarChar, metodo_pago)
            .input('numero_cheque', sql.VarChar, numero_cheque || null)
            .input('tasa_cambio', sql.Decimal(18, 4), tasa_cambio)
            .query(`
                INSERT INTO facturas (id_cliente, subtotal, iva, total, metodo_pago, numero_cheque, tasa_cambio, fecha_registro)
                OUTPUT INSERTED.id_factura
                VALUES (@id_cliente, @subtotal, @iva, @total, @metodo_pago, @numero_cheque, @tasa_cambio, GETDATE())
            `);

        res.status(201).json(result.recordset[0]);
    } catch (err) {
        console.error(err);
        res.status(500).send("Error al crear la factura: " + err.message);
    }
});

// Agregué esta ruta porque tu App.jsx la llama para guardar los productos de la factura
app.post('/facturas/detalles', async (req, res) => {
    try {
        const { detalles } = req.body;
        const pool = await sql.connect(dbConfig);
        
        for (const item of detalles) {
            await pool.request()
                .input('id_factura', sql.Int, item.id_factura)
                .input('id_producto', sql.Int, item.id_producto)
                .input('cantidad', sql.Int, item.cantidad)
                .input('precio_unitario', sql.Decimal(18, 2), item.precio_unitario)
                .input('subtotal_linea', sql.Decimal(18, 2), item.subtotal_linea)
                .query(`
                    INSERT INTO detalle_factura (id_factura, id_producto, cantidad, precio_unitario, subtotal_linea)
                    VALUES (@id_factura, @id_producto, @cantidad, @precio_unitario, @subtotal_linea)
                `);
        }
        res.status(201).json({ message: "Detalles guardados" });
    } catch (err) {
        console.error(err);
        res.status(500).send("Error en detalles: " + err.message);
    }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
    console.log(`🚀 Servidor corriendo en http://localhost:${PORT}`);
});