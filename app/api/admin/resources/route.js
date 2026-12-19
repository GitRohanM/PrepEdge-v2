import { NextResponse } from 'next/server';
import { objectId, recordChange } from '@/lib/admin/server';
import { connectDB } from '@/lib/db';
import { Resource } from '@/lib/models';
import { requireAuth } from '@/lib/middleware';
import { safeJson } from '@/lib/api';
import { logError, logInfo } from '@/lib/logger';

export const dynamic = 'force-dynamic';

// GET — list pending resources (admin only)
export async function GET(request) {
  const auth = await requireAuth(request, { adminOnly: true, requireActive: true });
  if (auth.error) return auth.error;

  try {
    await connectDB();
    const pending = await Resource.find({ isApproved: false })
      .populate('addedBy', 'name email')
      .sort({ createdAt: -1 })
      .lean();

    return NextResponse.json({ success: true, resources: pending });
  } catch (err) {
    logError('admin.resources_get_failed', { message: err.message });
    return NextResponse.json({ success: false, message: 'Failed to load pending resources' }, { status: 500 });
  }
}

// PUT — approve or reject a resource
export async function PUT(request) {
  const auth = await requireAuth(request, { adminOnly: true, requireActive: true });
  if (auth.error) return auth.error;

  try {
    await connectDB();

    const body = await safeJson(request);
    const { resourceId, action } = body || {};

    if (!objectId(resourceId)) return NextResponse.json({ success: false, message: 'resourceId is required' }, { status: 400 });
    if (!['approve', 'reject'].includes(action)) {
      return NextResponse.json({ success: false, message: 'action must be approve or reject' }, { status: 400 });
    }

    if (action === 'approve') {
      const item = await Resource.findOneAndUpdate({ _id: resourceId, isApproved: false }, { isApproved: true });
      if (!item) return NextResponse.json({ success: false, message: 'Pending resource not found' }, { status: 404 });
      const history = await recordChange(auth, 'resources', 'Approved resource', resourceId, item.title);
      logInfo('admin.resource_approved', { resourceId, adminId: auth.userId });
      return NextResponse.json({ success: true, ...history, message: 'Resource approved and now visible to users' });
    }

    // reject = delete
    const item = await Resource.findOneAndDelete({ _id: resourceId, isApproved: false });
    if (!item) return NextResponse.json({ success: false, message: 'Pending resource not found' }, { status: 404 });
    const history = await recordChange(auth, 'resources', 'Rejected resource', resourceId, item.title);
    logInfo('admin.resource_rejected', { resourceId, adminId: auth.userId });
    return NextResponse.json({ success: true, ...history, message: 'Resource rejected and removed' });
  } catch (err) {
    logError('admin.resource_action_failed', { message: err.message });
    return NextResponse.json({ success: false, message: 'Failed to process resource' }, { status: 500 });
  }
}
