import app from "./app.js";

const PORT = process.env.PORT || 3001;

app.listen(PORT, () => {
  console.log(`[QC & Vendor Quality backend] Running standalone on port ${PORT}`);
});
