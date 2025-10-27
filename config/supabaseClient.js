const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseAnonKey || !supabaseServiceKey) {
    console.error('❌ Supabase credentials missing. Check your .env file');
    process.exit(1);
}

// For authentication and normal operations
const supabase = createClient(supabaseUrl, supabaseAnonKey);

// For admin-only operations
const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

// Test connection
const testConnection = async () => {
    try {
        const { data, error } = await supabase.from('users').select('id').limit(1);
        if (error) throw error;
        console.log('✅ Supabase connection successful');
        console.log(`🔗 Project URL: ${supabaseUrl}`);
        return true;
    } catch (error) {
        console.error('❌ Supabase connection failed:', error.message);
        return false;
    }
};

module.exports = { supabase, supabaseAdmin, testConnection };
