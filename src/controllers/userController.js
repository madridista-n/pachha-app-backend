const { supabaseAdmin } = require('../config/supabase');
const { validationResult } = require('express-validator');

class UserController {
  // Get user profile
  async getProfile(req, res, next) {
    try {
      const userId = req.user.id;

      if (!supabaseAdmin) {
        return res.status(500).json({ success: false, message: 'Supabase not configured' });
      }

      const { data, error } = await supabaseAdmin
        .from('users')
        .select('*')
        .eq('id', userId)
        .single();

      if (error) throw error;

      res.json({
        success: true,
        data: {
          id: data.id,
          email: data.email,
          fullName: data.full_name,
          phone: data.phone,
          role: data.role,
          emailVerified: data.email_verified,
          createdAt: data.created_at
        }
      });
    } catch (error) {
      next(error);
    }
  }

  // Update user profile
  async updateProfile(req, res, next) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ 
          success: false, 
          errors: errors.array() 
        });
      }

      const userId = req.user.id;
      const { fullName, phone } = req.body;

      const updates = {};
      if (fullName) updates.full_name = fullName;
      if (phone) updates.phone = phone;
      updates.updated_at = new Date().toISOString();

      const { data, error } = await supabaseAdmin
        .from('users')
        .update(updates)
        .eq('id', userId)
        .select()
        .single();

      if (error) throw error;

      res.json({
        success: true,
        message: 'Profile updated successfully',
        data: {
          id: data.id,
          email: data.email,
          fullName: data.full_name,
          phone: data.phone
        }
      });
    } catch (error) {
      next(error);
    }
  }

  // Delete user account
  async deleteAccount(req, res, next) {
    try {
      const userId = req.user.id;

      const { error: dbError } = await supabaseAdmin
        .from('users')
        .delete()
        .eq('id', userId);

      if (dbError) throw dbError;

      const { error: authError } = await supabaseAdmin.auth.admin.deleteUser(userId);

      if (authError) throw authError;

      res.json({
        success: true,
        message: 'Account deleted successfully'
      });
    } catch (error) {
      next(error);
    }
  }

  // Get all users (Admin only)
  async getAllUsers(req, res, next) {
    try {
      const { page = 1, limit = 10, search = '' } = req.query;
      const offset = (page - 1) * limit;

      let query = supabaseAdmin
        .from('users')
        .select('*', { count: 'exact' });

      if (search) {
        query = query.or(`email.ilike.%${search}%,full_name.ilike.%${search}%`);
      }

      const { data, error, count } = await query
        .order('created_at', { ascending: false })
        .range(offset, offset + limit - 1);

      if (error) throw error;

      res.json({
        success: true,
        data: data.map(user => ({
          id: user.id,
          email: user.email,
          fullName: user.full_name,
          phone: user.phone,
          role: user.role,
          emailVerified: user.email_verified,
          createdAt: user.created_at,
          lastLogin: user.last_login
        })),
        pagination: {
          total: count,
          page: parseInt(page),
          limit: parseInt(limit),
          pages: Math.ceil(count / limit)
        }
      });
    } catch (error) {
      next(error);
    }
  }

  // Get user by ID (Admin only)
  async getUserById(req, res, next) {
    try {
      const { id } = req.params;

      const { data, error } = await supabaseAdmin
        .from('users')
        .select('*')
        .eq('id', id)
        .single();

      if (error) {
        if (error.code === 'PGRST116') {
          return res.status(404).json({
            success: false,
            message: 'User not found'
          });
        }
        throw error;
      }

      res.json({
        success: true,
        data: {
          id: data.id,
          email: data.email,
          fullName: data.full_name,
          phone: data.phone,
          role: data.role,
          emailVerified: data.email_verified,
          createdAt: data.created_at,
          lastLogin: data.last_login
        }
      });
    } catch (error) {
      next(error);
    }
  }

  // Update user role (Admin only)
  async updateUserRole(req, res, next) {
    try {
      const { id } = req.params;
      const { role } = req.body;

      if (!['customer', 'admin'].includes(role)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid role. Must be either "customer" or "admin"'
        });
      }

      const { data, error } = await supabaseAdmin
        .from('users')
        .update({ role, updated_at: new Date().toISOString() })
        .eq('id', id)
        .select()
        .single();

      if (error) {
        if (error.code === 'PGRST116') {
          return res.status(404).json({
            success: false,
            message: 'User not found'
          });
        }
        throw error;
      }

      res.json({
        success: true,
        message: 'User role updated successfully',
        data: {
          id: data.id,
          email: data.email,
          role: data.role
        }
      });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new UserController();