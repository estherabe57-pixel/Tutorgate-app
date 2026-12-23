# Run in VS Code
1. Back up your project (git commit), then extract this zip into tutorgate-stack and replace files.
2. Create .env with:
   VITE_SUPABASE_URL=your project URL
   VITE_SUPABASE_ANON_KEY=your anon key
3. npm uninstall @base44/sdk @base44/vite-plugin
   npm install @supabase/supabase-js
   npm run dev

# Supabase
- Check the table names at the top of src/api/base44Client.js against your SQL.
- Turn on Row Level Security. Users must not be able to edit their own profiles.role.
- Storage: create a private bucket "private-uploads" with upload policies.
- Auth > Email template "Confirm signup": include {{ .Token }} for the code.
- Auth > URL Configuration: add your local and Cloudflare URLs (and /**).
- Enable Realtime on the messages table.
- Enable Google under Auth > Providers.

# Cloudflare Pages
Build command: npm run build. Output folder: dist. Add the two VITE_ variables.
