# Blog CMS Hub — MCP Server

MCP (Model Context Protocol) cho phép AI Agent (Antigravity, Cursor, Claude Desktop, n8n, v.v.) hỗ trợ Admin quản lý nội dung trực tiếp:
- Xem thống kê & lượt xem (`get_hub_stats`)
- Quản lý Dự án (`list_projects`, `create_project`)
- Quản lý Danh mục (`list_categories`, `create_category`)
- Quản lý Bài viết (`list_posts`, `get_post`, `create_post`, `update_post`, `publish_post`, `delete_post`) — tự động sinh slug, reading time, TL;DR/FAQ (GEO) và xóa cache Redis.
- Duyệt thư viện Assets (`list_assets`) để lấy URL ảnh gắn vào bài viết.

## Cách 1: Kết nối qua HTTP (khuyên dùng cho remote / Docker)

Endpoint: `POST http://localhost:3000/api/mcp`  
Kiểm tra danh sách tools: `GET http://localhost:3000/api/mcp`

Nếu cấu hình `MCP_API_KEY` trong `.env`, gửi kèm header:
`Authorization: Bearer <MCP_API_KEY>`

## Cách 2: Kết nối qua Stdio (Antigravity / Cursor / Claude Desktop)

Thêm vào file cấu hình MCP (`mcp_config.json`):

```json
{
  "mcpServers": {
    "blog-cms-hub": {
      "command": "node",
      "args": ["e:/phuc-huy-corp/blog-cms-service/mcp/stdio-bridge.mjs"],
      "env": {
        "BLOG_CMS_MCP_URL": "http://localhost:3000/api/mcp",
        "MCP_API_KEY": "your-secret-mcp-key"
      }
    }
  }
}
```
