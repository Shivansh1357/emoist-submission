const express = require("express");
const therapists = require("./data");
const { log } = require("./logger");

const app = express();
const PORT = process.env.PORT || 3000;

app.get("/therapists", (req, res) => {
  const { id } = req.query;

  if (id) {
    const therapist = therapists.find((t) => t.id === Number(id));

    if (!therapist) {
      log(req.method, req.originalUrl, 404);
      return res.status(404).json({ error: "Therapist not found" });
    }

    log(req.method, req.originalUrl, 200);
    return res.json(therapist);
  }

  log(req.method, req.originalUrl, 200);
  res.json(therapists);
});

app.use((req, res) => {
  log(req.method, req.originalUrl, 404);
  res.status(404).json({ error: "Route not found" });
});

app.listen(PORT, () => {
  console.log(`Emotist API server running on http://localhost:${PORT}`);
});
