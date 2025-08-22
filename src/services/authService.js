const { supabaseAdmin } = require('../config/supabase');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const config = require('../config/environment');

class AuthService {
  // Register new user
  async register({ email, password, fullName, phone }) {
    try {
      if (!supabaseAdmin) throw new Error('Supabase not configured');

      // Check if user already exists
      const { data: existingUser } = await supabaseAdmin
        .from('users')
        .select('id')
        .eq('email', email)
        .single();

      if (existingUser) {
        throw new Error('User with this email already exists');
      }

      // Create auth user in Supabase
      const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
        email,
        password,
        email_confirm: false,
        user_metadata: {
          full_name: fullName,
          phone
        }
      });

      if (authError) throw authError;

      // Create user profile in database
      const { data: profile, error: profileError } = await supabaseAdmin
        .from('users')
        .insert([
          {
            id: authData.user.id,
            email,
            full_name: fullName,
            phone,
            role: 'customer',
            created_at: new Date().toISOString()
          }
        ])
        .select()
        .single();

      if (profileError) {
        // Rollback auth user if profile creation fails
        await supabaseAdmin.auth.admin.deleteUser(authData.user.id);
        throw profileError;
      }

      // Generate verification token
      const verificationToken = jwt.sign(
        { userId: authData.user.id, email },
        config.jwt.secret,
        { expiresIn: '24h' }
      );

      // TODO: Integrate email service to send verification email
      // await emailService.sendVerificationEmail(email, verificationToken);

      return {
        user: {
          id: profile.id,
          email: profile.email,
          fullName: profile.full_name,
          phone: profile.phone
        },
        message: 'Please check your email to verify your account'
      };
    } catch (error) {
      console.error('Registration error:', error);
      throw error;
    }
  }

  // Login user
  async login(email, password) {
    try {
      if (!supabaseAdmin) throw new Error('Supabase not configured');

      // Authenticate with Supabase
      const { data: authData, error: authError } = await supabaseAdmin.auth.signInWithPassword({
        email,
        password
      });

      if (authError) {
        if (authError.message && authError.message.includes('Invalid login credentials')) {
          throw new Error('Invalid email or password');
        }
        throw authError;
      }

      // Get user profile
      const { data: profile, error: profileError } = await supabaseAdmin
        .from('users')
        .select('*')
        .eq('id', authData.user.id)
        .single();

      if (profileError) throw profileError;

      // Generate custom JWT token
      const token = jwt.sign(
        {
          id: authData.user.id,
          email: authData.user.email,
          role: profile.role
        },
        config.jwt.secret,
        { expiresIn: config.jwt.expiresIn }
      );

      // Update last login
      await supabaseAdmin
        .from('users')
        .update({ last_login: new Date().toISOString() })
        .eq('id', authData.user.id);

      return {
        token,
        refreshToken: authData.session.refresh_token,
        user: {
          id: profile.id,
          email: profile.email,
          fullName: profile.full_name,
          phone: profile.phone,
          role: profile.role
        }
      };
    } catch (error) {
      console.error('Login error:', error);
      throw error;
    }
  }

  // Logout user
  async logout(token) {
    try {
      if (!supabaseAdmin) throw new Error('Supabase not configured');

      // Decode token to get user ID
      const decoded = jwt.verify(token, config.jwt.secret);
      
      // There is no direct signOut by userId in supabase-js admin; token invalidation typically client-side.
      // For now, this is a no-op server-side.
      return true;
    } catch (error) {
      console.error('Logout error:', error);
      throw error;
    }
  }

  // Refresh token
  async refreshToken(refreshToken) {
    try {
      if (!supabaseAdmin) throw new Error('Supabase not configured');

      const { data, error } = await supabaseAdmin.auth.refreshSession({
        refresh_token: refreshToken
      });

      if (error) throw error;

      // Generate new custom JWT
      const token = jwt.sign(
        {
          id: data.user.id,
          email: data.user.email
        },
        config.jwt.secret,
        { expiresIn: config.jwt.expiresIn }
      );

      return {
        token,
        refreshToken: data.session.refresh_token
      };
    } catch (error) {
      console.error('Token refresh error:', error);
      throw error;
    }
  }

  // Forgot password
  async forgotPassword(email) {
    try {
      if (!supabaseAdmin) throw new Error('Supabase not configured');

      const { error } = await supabaseAdmin.auth.resetPasswordForEmail(email, {
        redirectTo: `${config.client.url}/reset-password`
      });

      if (error) throw error;

      return true;
    } catch (error) {
      console.error('Forgot password error:', error);
      throw error;
    }
  }

  // Reset password
  async resetPassword(token, newPassword) {
    try {
      if (!supabaseAdmin) throw new Error('Supabase not configured');

      // In Supabase v2, password reset flow continues on client with access token from email link
      // Placeholder: require a valid session to update password; server-only reset not typical
      const { error } = await supabaseAdmin.auth.updateUser({
        password: newPassword
      });

      if (error) throw error;

      return true;
    } catch (error) {
      console.error('Reset password error:', error);
      throw error;
    }
  }

  // Verify email
  async verifyEmail(token) {
    try {
      if (!supabaseAdmin) throw new Error('Supabase not configured');

      const decoded = jwt.verify(token, config.jwt.secret);
      
      const { error } = await supabaseAdmin
        .from('users')
        .update({ email_verified: true })
        .eq('id', decoded.userId);

      if (error) throw error;

      return true;
    } catch (error) {
      console.error('Email verification error:', error);
      throw error;
    }
  }

  // Get current user
  async getCurrentUser(userId) {
    try {
      if (!supabaseAdmin) throw new Error('Supabase not configured');

      const { data, error } = await supabaseAdmin
        .from('users')
        .select('id, email, full_name, phone, role, created_at, email_verified')
        .eq('id', userId)
        .single();

      if (error) throw error;

      return {
        id: data.id,
        email: data.email,
        fullName: data.full_name,
        phone: data.phone,
        role: data.role,
        emailVerified: data.email_verified,
        createdAt: data.created_at
      };
    } catch (error) {
      console.error('Get current user error:', error);
      throw error;
    }
  }
}

module.exports = new AuthService();