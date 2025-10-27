const { testConnection } = require('./config/supabaseClient');

async function testSupabase() {
    console.log('🧪 Testing Supabase Connection...\n');
    
    const success = await testConnection();
    
    if (success) {
        console.log('\n🎉 Supabase connection successful!');
        console.log('💡 You can now start the backend server: npm run dev');
    } else {
        console.log('\n❌ Supabase connection failed.');
        console.log('💡 Check your .env file and Supabase project settings.');
    }
    
    process.exit();
}

testSupabase();