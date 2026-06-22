const express = require('express');
const cors = require('cors');
const apiRoutes = require('./src/api/routes');
const { clearCoverCache } = require('./src/covers/generator');

const app = express();
app.use(cors());

clearCoverCache();

app.use('/api', apiRoutes);

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
