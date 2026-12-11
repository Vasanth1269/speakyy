import cors from "cors";
import express from "express";
import apiRoutes from "./routes/index.js";
import { errorMiddleware } from "./middleware/error.middleware.js";
import { getAllowedFrontendOrigins } from "./lib/cors.js";
import { requireAllowedRequestOrigin } from "./middleware/csrf.middleware.js";

const app = express();

app.use(requireAllowedRequestOrigin);
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || getAllowedFrontendOrigins().includes(origin)) {
        callback(null, true);
        return;
      }
      callback(new Error("Origin not allowed"));
    },
    credentials: true,
  }),
);
app.use(express.json());
app.use("/api", apiRoutes);
app.use(errorMiddleware);

export default app;
