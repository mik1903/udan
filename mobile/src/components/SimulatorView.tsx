import React from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { PaymentLog } from '../types';
import { ZapIcon } from './Icons';
import { Colors } from '../theme/colors';

interface SimulatorViewProps {
  amount: string;
  onSetAmount: (amt: string) => void;
  utr: string;
  onSetUtr: (utr: string) => void;
  onTriggerSimulation: () => void;
  paymentLogs: PaymentLog[];
}

export function SimulatorView({
  amount,
  onSetAmount,
  utr,
  onSetUtr,
  onTriggerSimulation,
  paymentLogs,
}: SimulatorViewProps) {
  const quickPills = ['616', '450', '1232', '85', '275'];

  return (
    <View style={styles.card}>
      {/* Header matching Profile Section Headers */}
      <View style={styles.sectionHeader}>
        <View style={styles.headerTitleRow}>
          <ZapIcon size={18} color={Colors.black} />
          <Text style={styles.sectionTitle}>Payment Ingestion Bench</Text>
        </View>
      </View>

      <Text style={styles.sectionSubtitle}>
        Companion Android listener simulator for bank credit SMS & UPI notifications
      </Text>

      {/* Simulator Inputs Box */}
      <View style={styles.simInputBox}>
        <Text style={styles.label}>Incoming Payment Amount (₹)</Text>
        <TextInput
          style={styles.input}
          value={amount}
          onChangeText={onSetAmount}
          keyboardType="numeric"
          placeholder="e.g. 616"
          placeholderTextColor={Colors.muted}
        />

        {/* Quick Fill Pills */}
        <View style={styles.pillsRow}>
          <Text style={styles.pillsLabel}>Quick fill:</Text>
          {quickPills.map((p) => (
            <TouchableOpacity
              key={p}
              style={[styles.pill, amount === p && styles.pillActive]}
              onPress={() => onSetAmount(p)}
            >
              <Text style={[styles.pillText, amount === p && styles.pillTextActive]}>
                ₹{p}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={[styles.label, { marginTop: 12 }]}>
          12-Digit UPI Reference Number (UTR)
        </Text>
        <TextInput
          style={styles.input}
          value={utr}
          onChangeText={onSetUtr}
          placeholder="Auto-generated if left blank"
          placeholderTextColor={Colors.muted}
        />

        <TouchableOpacity
          style={styles.simulateBtn}
          onPress={onTriggerSimulation}
          activeOpacity={0.85}
        >
          <ZapIcon size={15} color="#FFFFFF" strokeWidth={2.8} />
          <Text style={styles.simulateBtnText}>Simulate Bank Payment Notification</Text>
        </TouchableOpacity>
      </View>

      {/* Recent Activity Feed */}
      <View style={styles.feedHeaderRow}>
        <Text style={styles.logsSectionHeading}>Ingestion Activity Feed</Text>
        <Text style={styles.logsCountText}>{paymentLogs.length} events</Text>
      </View>

      {paymentLogs.length === 0 ? (
        <View style={styles.emptyLog}>
          <Text style={styles.emptyLogText}>No notifications logged yet.</Text>
        </View>
      ) : (
        <View style={styles.logsList}>
          {paymentLogs.slice(0, 5).map((log) => {
            const isMatched = log.isMatched;
            const timeStr = new Date(log.createdAt).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
            });

            return (
              <View key={log.id} style={styles.logCard}>
                <View style={styles.logTop}>
                  <Text style={styles.logAmount}>₹{log.amount.toFixed(2)}</Text>
                  <View
                    style={[
                      styles.logBadge,
                      isMatched ? styles.logBadgeOk : styles.logBadgeUnmatched,
                    ]}
                  >
                    <Text
                      style={[
                        styles.logBadgeText,
                        isMatched ? styles.logTextOk : styles.logTextUnmatched,
                      ]}
                    >
                      {isMatched ? 'MATCHED & PAID' : 'UNMATCHED'}
                    </Text>
                  </View>
                </View>

                <Text style={styles.logRawText} numberOfLines={2}>
                  {log.rawNotification || 'Direct payment sync'}
                </Text>

                <View style={styles.logFooter}>
                  <Text style={styles.logMeta}>
                    {timeStr} • Source: {log.source}
                  </Text>
                  {log.utr && <Text style={styles.logUtr}>Ref: {log.utr}</Text>}
                </View>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: '#ECEFF2',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
    marginBottom: 20,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F3F5',
    marginBottom: 6,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.black,
    letterSpacing: -0.2,
  },
  sectionSubtitle: {
    fontSize: 11,
    color: Colors.muted,
    lineHeight: 15,
    marginBottom: 12,
  },
  simInputBox: {
    backgroundColor: '#F8F9FA',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginBottom: 14,
  },
  label: {
    fontSize: 10.5,
    fontWeight: '700',
    color: Colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13.5,
    color: Colors.black,
    fontWeight: '600',
  },
  pillsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
    flexWrap: 'wrap',
  },
  pillsLabel: {
    fontSize: 11,
    color: Colors.muted,
    fontWeight: '600',
  },
  pill: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  pillActive: {
    backgroundColor: Colors.black,
    borderColor: Colors.black,
  },
  pillText: {
    fontSize: 11,
    color: Colors.black,
    fontWeight: '700',
  },
  pillTextActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  simulateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.black,
    paddingVertical: 12,
    borderRadius: 12,
    marginTop: 14,
    gap: 7,
    shadowColor: Colors.black,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 2,
  },
  simulateBtnText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '800',
  },
  feedHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  logsSectionHeading: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  logsCountText: {
    fontSize: 10.5,
    color: Colors.muted,
    fontWeight: '600',
  },
  logsList: {
    gap: 8,
  },
  emptyLog: {
    padding: 16,
    alignItems: 'center',
  },
  emptyLogText: {
    fontSize: 11.5,
    color: Colors.muted,
  },
  logCard: {
    backgroundColor: '#F8F9FA',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  logTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  logAmount: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.black,
  },
  logBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  logBadgeOk: {
    backgroundColor: '#ECFDF5',
  },
  logBadgeUnmatched: {
    backgroundColor: '#FFFBEB',
  },
  logBadgeText: {
    fontSize: 9.5,
    fontWeight: '800',
  },
  logTextOk: {
    color: '#065F46',
  },
  logTextUnmatched: {
    color: '#92400E',
  },
  logRawText: {
    fontSize: 11,
    color: '#4B5563',
    lineHeight: 15,
    marginVertical: 4,
  },
  logFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  logMeta: {
    fontSize: 9.5,
    color: Colors.muted,
  },
  logUtr: {
    fontSize: 9.5,
    color: Colors.black,
    fontWeight: '600',
  },
});
