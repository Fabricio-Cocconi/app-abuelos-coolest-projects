const express = require('express');
const path = require('path');
const appRoutes = require('./app');

const server = express();
const PORT = process.env.PORT || 3000;

server.use(express.static(path.join(__dirname, '..', 'public')));
server.use(appRoutes);

server.listen(PORT, () => {
  console.log(`Servidor App Abuelos (Coolest Projects Argentina) corriendo en http://localhost:${PORT}`);
});
