const express = require('express');
const jwt = require('jsonwebtoken');
const { supabase } = require('../config/supabaseClient');
const router = express.Router();

// Permanent simple login - no bcrypt
router.post('/login', async (req, res) => {
    const { email, password } = req.body;

    try {
        console.log('🔐 Login attempt:', email);

        // Find user by email
        const { data: users, error } = await supabase
            .from('users')
            .select('*')
            .eq('email', email)
            .limit(1);

        if (error) {
            console.error('Supabase error:', error);
            return res.status(500).json({ error: 'Database error' });
        }

        if (!users || users.length === 0) {
            return res.status(401).json({ error: 'Invalid email or password' });
        }

        const user = users[0];

        // ✅ PERMANENT: Simple password comparison
        if (password !== user.password) {
            return res.status(401).json({ error: 'Invalid email or password' });
        }

        // Generate JWT token
        const token = jwt.sign(
            { 
                userId: user.id, 
                email: user.email, 
                role: user.role 
            },
            process.env.JWT_SECRET,
            { expiresIn: '24h' }
        );

        console.log('✅ Login successful for:', user.email);

        res.json({
            message: 'Login successful',
            token,
            user: {
                id: user.id,
                email: user.email,
                full_name: user.full_name,
                role: user.role,
                faculty: user.faculty
            }
        });

    } catch (error) {
        console.error('❌ Login error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Permanent simple registration - no bcrypt
router.post('/register', async (req, res) => {
    const { email, password, full_name, role, faculty } = req.body;

    try {
        // Check if user exists
        const { data: existingUsers, error: checkError } = await supabase
            .from('users')
            .select('id')
            .eq('email', email)
            .limit(1);

        if (checkError) throw checkError;

        if (existingUsers && existingUsers.length > 0) {
            return res.status(400).json({ error: 'User already exists' });
        }

        // ✅ PERMANENT: Store plain password
        const { data: newUser, error: insertError } = await supabase
            .from('users')
            .insert([
                {
                    email,
                    password: password, // Store as plain text
                    full_name,
                    role,
                    faculty
                }
            ])
            .select();

        if (insertError) throw insertError;

        res.json({ 
            message: 'User registered successfully',
            userId: newUser[0].id 
        });

    } catch (error) {
        console.error('❌ Registration error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

module.exports = router;