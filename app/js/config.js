/* Cấu hình — đổi backend ở đây, không sửa chỗ khác. */
window.APP_CONFIG = {
  // Cùng origin với server Node (server/server.mjs). Nếu chuyển sang Supabase:
  // apiBase: "https://<project>.supabase.co/functions/v1/api"
  apiBase: "/api",
  limitMs: 15000,
  target: 40,
};
