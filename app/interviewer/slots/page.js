'use client';
import { useState, useEffect } from 'react';
import { Card } from '@/components/ui/PrepCard';
import { GradientButton } from '@/components/ui/GradientButton';
import { Label } from '@/components/ui/label';
import { Pill } from '@/components/ui/Pill';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { Calendar, Clock, Timer, Check, Trash2, Sparkles, AlertCircle, Plus, CalendarRange } from 'lucide-react';

const TIMES = [
  '08:00', '08:30', '09:00', '09:30', '10:00', '10:30', '11:00', '11:30', 
  '12:00', '12:30', '13:00', '13:30', '14:00', '14:30', '15:00', '15:30', 
  '16:00', '16:30', '17:00', '17:30', '18:00', '18:30', '19:00', '19:30', 
  '20:00', '20:30', '21:00'
];

export default function SlotsPage() {
  const [slots, setSlots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [date, setDate] = useState('');
  const [start, setStart] = useState('10:00');
  const [end, setEnd] = useState('11:00');

  useEffect(() => {
    const nextDay = new Date();
    nextDay.setDate(nextDay.getDate() + 1);
    setDate(nextDay.toISOString().split('T')[0]);

    fetch('/api/slots', { credentials: 'include' })
      .then((response) => response.json())
      .then((data) => {
        if (data.success) setSlots(data.slots || []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const addSlot = async () => {
    if (!date || !start || !end) return;
    setSaving(true);
    const response = await fetch('/api/slots', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slots: [{ date, startTime: start, endTime: end }] }),
    });
    const data = await response.json();
    if (data.success) {
      setSlots((current) => [...current, ...data.slots]);
    } else {
      alert(data.message || 'Unable to save slot');
    }
    setSaving(false);
  };

  const deleteSlot = async (id) => {
    await fetch('/api/slots', {
      method: 'DELETE',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    });
    setSlots((current) => current.filter((slot) => slot._id !== id));
  };

  const byDate = slots.reduce((acc, slot) => {
    if (!acc[slot.date]) acc[slot.date] = [];
    acc[slot.date].push(slot);
    return acc;
  }, {});

  if (loading) {
    return (
      <div className="p-8 flex flex-col items-center justify-center min-h-[260px] gap-3">
        <div style={{ width: 36, height: 36, border: '3px solid rgba(59, 130, 246, 0.1)', borderTop: '3px solid #3b82f6', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
        <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
        <p className="text-slate-400 text-sm">Loading availability...</p>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="max-w-[1080px] space-y-6"
    >
      <div>
        <h1 className="text-[28px] font-extrabold tracking-[-0.03em] text-[#0f172a] dark:text-white leading-tight">
          Availability <span className="gradient-text">Slots</span> 📅
        </h1>
        <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">
          Set your available time slots. Students can only book sessions during these active windows.
        </p>
      </div>

      {/* 2-Column Console Layout */}
      <div className="grid grid-cols-12 gap-6 items-start">
        {/* Left Column: Persistent Form Card */}
        <div className="col-span-12 lg:col-span-4 space-y-4">
          <Card className="border-2 border-brand bg-[#3b82f6]/[0.01] dark:bg-[#8b5cf6]/[0.01] p-5 md:p-6 space-y-5 shadow-glow">
            <div className="pb-3 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center">
              <h3 className="font-extrabold text-[#0f172a] dark:text-white text-base">New Time Slot</h3>
              <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 flex items-center gap-1">
                <Sparkles size={12} className="text-amber-500" /> Active panel
              </span>
            </div>

            <div className="space-y-2">
              <Label className="text-xs font-bold uppercase text-[#94a3b8] tracking-wider flex items-center gap-1.5">
                <Calendar size={13} className="text-blue-500" /> Select Date
              </Label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                min={new Date(Date.now() + 86400000).toISOString().split('T')[0]}
                className="flex h-11 w-full rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-2.5 text-sm font-semibold text-[#0f172a] dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-xs font-bold uppercase text-[#94a3b8] tracking-wider flex items-center gap-1.5">
                <Clock size={13} className="text-violet-500" /> Start Time
              </Label>
              <select
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200/80 dark:border-slate-800 text-sm font-semibold text-[#0f172a] dark:text-slate-200 bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                value={start}
                onChange={(e) => setStart(e.target.value)}
              >
                {TIMES.map((time) => (
                  <option key={time} value={time}>{time}</option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <Label className="text-xs font-bold uppercase text-[#94a3b8] tracking-wider flex items-center gap-1.5">
                <Timer size={13} className="text-emerald-500" /> End Time
              </Label>
              <select
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200/80 dark:border-slate-800 text-sm font-semibold text-[#0f172a] dark:text-slate-200 bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                value={end}
                onChange={(e) => setEnd(e.target.value)}
              >
                {TIMES.filter((time) => time > start).map((time) => (
                  <option key={time} value={time}>{time}</option>
                ))}
              </select>
            </div>

            <div className="pt-2 border-t border-slate-100 dark:border-slate-850">
              <GradientButton
                onClick={addSlot}
                disabled={saving}
                className="w-full h-11 shadow-md shadow-blue-500/10 font-bold text-xs gap-1.5"
              >
                <Plus size={14} strokeWidth={2.5} />
                {saving ? 'Adding Slot...' : 'Add Availability Slot'}
              </GradientButton>
            </div>
          </Card>
        </div>

        {/* Right Column: Availability Days Feed */}
        <div className="col-span-12 lg:col-span-8 space-y-5">
          {Object.keys(byDate).length === 0 ? (
            <Card className="flex flex-col items-center justify-center py-16 text-center border-2 border-dashed border-slate-200 dark:border-white/10 bg-transparent">
              <div className="w-14 h-14 rounded-full bg-slate-100 dark:bg-slate-900 text-slate-500 dark:text-slate-400 flex items-center justify-center text-2xl mb-4 shadow-sm">
                <CalendarRange size={24} className="opacity-70" />
              </div>
              <h3 className="font-extrabold text-slate-900 dark:text-slate-100 text-base mb-1.5">No slots listed yet</h3>
              <p className="text-slate-500 dark:text-slate-400 text-xs max-w-xs leading-relaxed">
                Add dates and times in the left time slot selector card to publish your session availability.
              </p>
            </Card>
          ) : (
            <div className="space-y-6">
              {Object.entries(byDate).map(([day, dateSlots]) => (
                <div 
                  key={day} 
                  className="rounded-[28px] border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 overflow-hidden shadow-[0_18px_50px_rgba(15,23,42,0.04)]"
                >
                  {/* Header band */}
                  <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800 bg-gradient-to-r from-slate-50/50 via-white to-blue-50/10 dark:from-slate-900/30 dark:via-slate-950 dark:to-transparent">
                    <div>
                      <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1">
                        Availability Day
                      </p>
                      <p className="text-base font-extrabold text-slate-900 dark:text-white leading-none">
                        {new Date(`${day}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}
                      </p>
                    </div>
                    <Pill variant="info" className="px-3.5 py-1.5 flex items-center gap-1.5 text-[10px] font-extrabold tracking-wider uppercase">
                      Slots Count: {dateSlots.length}
                    </Pill>
                  </div>

                  {/* Slots Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-5">
                    {dateSlots.map((slot) => (
                      <div
                        key={slot._id}
                        className={cn(
                          'relative overflow-hidden rounded-[22px] border p-4 transition-all',
                          slot.isBooked
                            ? 'border-amber-200 dark:border-amber-500/25 bg-gradient-to-br from-amber-500/[0.03] to-orange-500/[0.03] text-amber-800 dark:text-amber-400'
                            : 'border-slate-200 dark:border-slate-800 bg-gradient-to-br from-slate-50/40 to-white dark:from-slate-900/40 dark:to-slate-950 text-blue-800 dark:text-slate-200 hover:-translate-y-0.5 hover:shadow-[0_12px_24px_rgba(15,23,42,0.05)]'
                        )}
                      >
                        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,255,255,0.7),transparent_40%)] pointer-events-none" />
                        <div className="relative flex items-start justify-between gap-3">
                          <div>
                            <div className="text-[10px] font-bold uppercase tracking-wider opacity-60 mb-2.5">
                              {slot.isBooked ? 'Booked Session' : 'Open For Booking'}
                            </div>
                            <div className="text-2xl font-black leading-none text-slate-900 dark:text-white">
                              {slot.startTime}
                            </div>
                            <div className="text-sm font-semibold opacity-75 mt-1 text-slate-500 dark:text-slate-400">
                              to {slot.endTime}
                            </div>
                          </div>

                          {slot.isBooked ? (
                            <Pill variant="warning" className="px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-widest">
                              Reserved
                            </Pill>
                          ) : (
                            <button
                              onClick={() => deleteSlot(slot._id)}
                              className="p-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-500 dark:bg-red-500/10 dark:hover:bg-red-500/20 dark:text-red-400 border border-red-100 dark:border-red-550/20 transition-all cursor-pointer shrink-0 hover:scale-[1.03]"
                              title="Remove Slot"
                            >
                              <Trash2 size={13.5} />
                            </button>
                          )}
                        </div>
                        <div className="relative mt-4 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                          <div 
                            className={cn('h-full rounded-full', slot.isBooked ? 'w-full bg-amber-400' : 'w-3/4 bg-brand')} 
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}
