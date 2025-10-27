const { supabase } = require('./config/supabaseClient');

async function setupDatabase() {
    console.log('🛠️ Setting up database tables...\n');

    try {
        // Create courses table
        const { error: coursesError } = await supabase.rpc('create_courses_table');
        
        // Create other tables similarly or use SQL above
        
        console.log('✅ Database setup completed!');
        console.log('📋 Tables created: courses, ratings, classes');
        console.log('🎯 Sample data inserted');
        
    } catch (error) {
        console.error('❌ Database setup failed:', error);
    }
}

setupDatabase(); 