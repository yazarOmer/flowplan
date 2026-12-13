import { env } from "@config/env";
import { createApp } from "./app";

const app = createApp();

app.listen(env.PORT, () => {
  console.log(
    `FlowPlan API http://localhost:${env.PORT} adresinde çalışıyor (${env.NODE_ENV})`,
  );
});
