// Keep tests independent of developer credentials and external services.
Object.assign(process.env, {
  NODE_ENV: "test",
  FRONTEND_ORIGIN: "http://localhost:5173",
  MONGODB_URI: "mongodb://127.0.0.1:27017/certivault_test",
  JWT_ACCESS_SECRET: "test-access-secret-with-more-than-32-characters",
  REDIS_URL: "",
  REDIS_HOST: "",
  GOOGLE_CLIENT_ID: "",
  GOOGLE_CLIENT_SECRET: "",
});
delete process.env.GOOGLE_CALLBACK_URL;
