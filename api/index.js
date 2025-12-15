const express = require("express");
const app = express();

app.use(express.json());

app.get("/health", (req, res) => {
  res.send("OK");
});

app.get("/resources", (req, res) => {
  res.json([
    { id: 1, name: "Documento PDF" },
    { id: 2, name: "Imagen PNG" }
  ]);
});

app.listen(3000, () => {
  console.log("API running on port 3000");
});
