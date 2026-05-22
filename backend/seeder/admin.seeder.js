import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import User from '../src/models/User.js';
dotenv.config();

export const seedAdmin = async () => {
  try {
    // Check if admin already exists
    const adminExists = await User.findOne({ role: 'admin' });
    
    if (adminExists) {
      console.log('✅ Admin already exists:', adminExists.email);
      return;
    }
    
    // Create default admin (ONLY FOR DEVELOPMENT)
    // CHANGE PASSWORD TO SIMPLE ONE
    const hashedPassword = await bcrypt.hash('admin123', 10);
    
    const admin = await User.create({
      name: 'System Administrator',
      email: 'admin@examora.com',
      password: hashedPassword,
      role: 'admin',
      isActive: true,
      createdAt: new Date()
    });
    
    // console.log('✅ Default admin created');
    // console.log('📧 Email: admin@examora.com');
    // console.log('🔑 Password: admin123');
    // console.log('⚠️  CHANGE THIS PASSWORD IN PRODUCTION!');
    
  } catch (error) {
    console.error('Seeder error:', error.message);
  }
};