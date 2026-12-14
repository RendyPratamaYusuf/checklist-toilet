
const SUPABASE_URL = 'https://zlfqaohcckfvawgsszec.supabase.co';
const SUPABASE_KEY = 'sb_publishable_Xlye1NNpvIYZ9syYRNvL0Q_dyLJeOOC';

export const sb = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_KEY
);