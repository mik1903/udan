import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '../prisma';
import { ENV } from '../config/env';
import { AuthRequest } from '../middlewares/auth';

export class AuthController {
  public static async register(req: Request, res: Response) {
    try {
      const { orgName, name, phone, password, address, hasGst, gstNumber, defaultUpiId } = req.body;

      if (!orgName || !name || !phone || !password) {
        return res.status(400).json({ error: 'orgName, name, phone, and password are required' });
      }

      const existingOrgUser = await prisma.user.findFirst({
        where: { phone },
      });
      if (existingOrgUser) {
        return res.status(400).json({ error: 'Phone number already registered with an organization' });
      }

      const passwordHash = await bcrypt.hash(password, 10);

      const cleanGst = gstNumber && String(gstNumber).trim().toLowerCase() !== 'not registered'
        ? String(gstNumber).trim().toUpperCase()
        : null;
      const resolvedHasGst = hasGst !== undefined ? Boolean(hasGst && cleanGst) : Boolean(cleanGst);

      // Create Organization, Owner User, and default UPI account in a transaction
      const result = await prisma.$transaction(async (tx) => {
        const org = await tx.organization.create({
          data: {
            name: orgName,
            phone,
            address,
            hasGst: resolvedHasGst,
            gstNumber: resolvedHasGst ? cleanGst : null,
          },
        });

        const user = await tx.user.create({
          data: {
            orgId: org.id,
            name,
            phone,
            passwordHash,
            role: 'OWNER',
          },
        });

        // Create default UPI account if provided
        if (defaultUpiId) {
          await tx.upiAccount.create({
            data: {
              orgId: org.id,
              upiId: defaultUpiId,
              payeeName: orgName,
              dailyCap: ENV.UPI_DAILY_CAP_DEFAULT,
              isDefault: true,
            },
          });
        }

        return { org, user };
      });

      const token = jwt.sign(
        {
          userId: result.user.id,
          orgId: result.org.id,
          role: result.user.role,
          name: result.user.name,
          phone: result.user.phone,
        },
        ENV.JWT_SECRET as jwt.Secret,
        { expiresIn: '30d' }
      );

      return res.status(201).json({
        message: 'Organization and owner account created successfully',
        token,
        user: {
          id: result.user.id,
          name: result.user.name,
          phone: result.user.phone,
          role: result.user.role,
        },
        organization: result.org,
      });
    } catch (err: any) {
      console.error('[AuthController.register] Error:', err);
      return res.status(500).json({ error: err.message || 'Internal server error' });
    }
  }

  public static async login(req: Request, res: Response) {
    try {
      const { phone, password } = req.body;
      if (!phone || !password) {
        return res.status(400).json({ error: 'Phone and password are required' });
      }

      const user = await prisma.user.findFirst({
        where: { phone, isActive: true },
        include: { organization: true },
      });

      if (!user) {
        return res.status(401).json({ error: 'Invalid phone number or password' });
      }

      const isMatch = await bcrypt.compare(password, user.passwordHash);
      if (!isMatch) {
        return res.status(401).json({ error: 'Invalid phone number or password' });
      }

      const token = jwt.sign(
        {
          userId: user.id,
          orgId: user.orgId,
          role: user.role,
          name: user.name,
          phone: user.phone,
        },
        ENV.JWT_SECRET as jwt.Secret,
        { expiresIn: '30d' }
      );

      return res.json({
        message: 'Login successful',
        token,
        user: {
          id: user.id,
          name: user.name,
          phone: user.phone,
          role: user.role,
        },
        organization: user.organization,
      });
    } catch (err: any) {
      console.error('[AuthController.login] Error:', err);
      return res.status(500).json({ error: err.message || 'Internal server error' });
    }
  }

  public static async me(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      const user = await prisma.user.findUnique({
        where: { id: req.user.userId },
        include: { organization: true },
      });

      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }

      return res.json({
        user: {
          id: user.id,
          name: user.name,
          phone: user.phone,
          email: user.email,
          role: user.role,
        },
        organization: user.organization,
      });
    } catch (err: any) {
      return res.status(500).json({ error: err.message || 'Internal server error' });
    }
  }

  public static async listStaff(req: AuthRequest, res: Response) {
    try {
      const orgId = req.user!.orgId;
      const staff = await prisma.user.findMany({
        where: { orgId },
        select: {
          id: true,
          name: true,
          phone: true,
          email: true,
          role: true,
          isActive: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'asc' },
      });
      return res.json({ staff });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  public static async addStaff(req: AuthRequest, res: Response) {
    try {
      const orgId = req.user!.orgId;
      const { name, phone, password, role } = req.body;

      if (!name || !phone || !password) {
        return res.status(400).json({ error: 'Name, phone, and password are required' });
      }

      const existing = await prisma.user.findFirst({
        where: { orgId, phone },
      });
      if (existing) {
        return res.status(400).json({ error: 'A staff member with this phone already exists in your organization' });
      }

      const passwordHash = await bcrypt.hash(password, 10);
      const newStaff = await prisma.user.create({
        data: {
          orgId,
          name,
          phone,
          passwordHash,
          role: role || 'CASHIER',
        },
        select: {
          id: true,
          name: true,
          phone: true,
          role: true,
          isActive: true,
        },
      });

      return res.status(201).json({ message: 'Staff member added', staff: newStaff });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }
}
