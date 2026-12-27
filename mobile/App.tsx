import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  api,
  clearAuthToken,
  getStoredAuthToken,
  setAuthToken,
  type Collection,
  type DashboardSummary,
  type Member,
} from './api';

type Tab = 'overview' | 'members' | 'collections';

const colors = {
  navy: '#001f3f',
  saffron: '#f28c28',
  background: '#f4f6f9',
  text: '#182230',
  muted: '#657386',
  border: '#e2e7ee',
  green: '#18864b',
  red: '#bd3030',
  white: '#ffffff',
};

function getErrorMessage(error: unknown) {
  if (typeof error === 'object' && error !== null && 'response' in error) {
    const response = (error as { response?: { data?: { error?: string } } }).response;
    if (response?.data?.error) return response.data.error;
  }
  if (error instanceof Error && error.message) return error.message;
  return 'Could not connect to the society server. Check your connection and try again.';
}

function getErrorStatus(error: unknown) {
  if (typeof error === 'object' && error !== null && 'response' in error) {
    return (error as { response?: { status?: number } }).response?.status;
  }
  return undefined;
}

function localDateString(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function currency(value?: number) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(value || 0);
}

function monthLabel(date: Date) {
  return date.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
}

function App() {
  const [authenticated, setAuthenticated] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [sessionNotice, setSessionNotice] = useState('');
  const [tab, setTab] = useState<Tab>('overview');
  const [userName, setUserName] = useState('');

  useEffect(() => {
    const restoreSession = async () => {
      try {
        const token = await getStoredAuthToken();
        if (token) {
          setAuthToken(token);
          try {
            const response = await api.get('/auth/me');
            setUserName(response.data.full_name || response.data.username);
            setAuthenticated(true);
          } catch (error) {
            if (getErrorStatus(error) === 401) {
              await clearAuthToken();
            } else {
              setSessionNotice(`Could not verify your saved sign-in. ${getErrorMessage(error)}`);
            }
          }
        }
      } catch (error) {
        setSessionNotice(`Could not access secure sign-in storage. ${getErrorMessage(error)}`);
      } finally {
        setCheckingSession(false);
      }
    };
    void restoreSession();
  }, []);

  const signOut = async () => {
    let serverSignOutFailed = false;
    let secureStorageFailed = false;
    try {
      await api.post('/auth/logout');
    } catch {
      serverSignOutFailed = true;
    }
    try {
      await clearAuthToken();
    } catch {
      secureStorageFailed = true;
    } finally {
      setAuthenticated(false);
      setUserName('');
    }
    if (serverSignOutFailed || secureStorageFailed) {
      const details = [
        serverSignOutFailed && 'The server could not confirm sign-out; the access token expires within 12 hours.',
        secureStorageFailed && 'The saved sign-in could not be removed from this device.',
      ].filter(Boolean).join('\n');
      Alert.alert('Signed out', details);
    }
  };

  if (checkingSession) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={colors.navy} />
        <Text style={styles.loadingText}>Connecting to your society…</Text>
        <StatusBar style="dark" />
      </View>
    );
  }

  if (!authenticated) {
    return (
      <>
        <LoginScreen
          onLogin={(name) => {
            setUserName(name);
            setSessionNotice('');
            setAuthenticated(true);
          }}
          notice={sessionNotice}
        />
        <StatusBar style="dark" />
      </>
    );
  }

  return (
    <View style={styles.app}>
      <StatusBar style="light" />
      <View style={styles.header}>
        <View>
          <Text style={styles.brand}>SAMAJ</Text>
          <Text style={styles.headerSubtitle}>Society Management</Text>
        </View>
        <Pressable accessibilityRole="button" onPress={signOut} style={styles.signOut}>
          <Text style={styles.signOutText}>Sign out</Text>
        </Pressable>
      </View>
      <View style={styles.greeting}>
        <Text style={styles.greetingTitle}>Namaste, {userName}</Text>
        <Text style={styles.greetingSubtitle}>Your society at a glance</Text>
      </View>
      <View style={styles.screen}>
        {tab === 'overview' && <DashboardScreen onOpenCollections={() => setTab('collections')} />}
        {tab === 'members' && <MembersScreen />}
        {tab === 'collections' && <CollectionsScreen />}
      </View>
      <View style={styles.tabBar}>
        <TabButton label="Overview" icon="⌂" active={tab === 'overview'} onPress={() => setTab('overview')} />
        <TabButton label="Members" icon="♙" active={tab === 'members'} onPress={() => setTab('members')} />
        <TabButton label="Collections" icon="₹" active={tab === 'collections'} onPress={() => setTab('collections')} />
      </View>
    </View>
  );
}

function LoginScreen({ onLogin, notice }: { onLogin: (name: string) => void; notice: string }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const login = async () => {
    if (!username.trim() || !password) {
      Alert.alert('Sign in', 'Enter your username and password.');
      return;
    }
    setLoading(true);
    try {
      const response = await api.post('/auth/mobile-login', {
        username: username.trim(),
        password,
      });
      const token = response.data.access_token;
      if (!token) throw new Error('The server did not return an access token.');
      await setAuthToken(token);
      onLogin(response.data.user.full_name || response.data.user.username);
    } catch (error) {
      Alert.alert('Unable to sign in', getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.loginPage}
    >
      <ScrollView contentContainerStyle={styles.loginContent} keyboardShouldPersistTaps="handled">
        <View style={styles.logoMark}>
          <Text style={styles.logoMarkText}>S</Text>
        </View>
        <Text style={styles.loginTitle}>Welcome back</Text>
        <Text style={styles.loginSubtitle}>Sign in to manage your society</Text>
        <View style={styles.loginCard}>
          {notice ? <Text accessibilityRole="alert" style={styles.inlineError}>{notice}</Text> : null}
          <Text style={styles.inputLabel}>Username</Text>
          <TextInput
            accessibilityLabel="Username"
            autoCapitalize="none"
            autoCorrect={false}
            onChangeText={setUsername}
            placeholder="Enter your username"
            placeholderTextColor="#98a2b3"
            style={styles.input}
            value={username}
          />
          <Text style={styles.inputLabel}>Password</Text>
          <TextInput
            accessibilityLabel="Password"
            onChangeText={setPassword}
            onSubmitEditing={login}
            placeholder="Enter your password"
            placeholderTextColor="#98a2b3"
            secureTextEntry
            style={styles.input}
            value={password}
          />
          <Pressable
            accessibilityRole="button"
            disabled={loading}
            onPress={login}
            style={[styles.primaryButton, loading && styles.disabledButton]}
          >
            {loading ? <ActivityIndicator color={colors.white} /> : <Text style={styles.primaryButtonText}>Sign in</Text>}
          </Pressable>
        </View>
        <Text style={styles.loginFooter}>Secure access for society administrators</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function DashboardScreen({ onOpenCollections }: { onOpenCollections: () => void }) {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError('');
    try {
      const response = await api.get('/dashboard/summary');
      setSummary(response.data);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const timeout = setTimeout(() => void load(), 0);
    return () => clearTimeout(timeout);
  }, [load]);

  if (loading) return <Loading />;
  if (error && !summary) return <ErrorState message={error} onRetry={() => void load()} />;

  const society = summary?.society_summary;
  const current = summary?.current_month;

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} />}
    >
      <Text style={styles.sectionTitle}>{monthLabel(new Date())} overview</Text>
      {error ? <Text style={styles.inlineError}>{error}</Text> : null}
      <View style={styles.statGrid}>
        <StatCard label="Active members" value={String(society?.active_members || 0)} accent={colors.navy} />
        <StatCard label="Cash collected" value={currency(society?.total_cash_collected)} accent={colors.green} />
        <StatCard label="Pending collection" value={currency(society?.total_pending_collection)} accent={colors.saffron} />
        <StatCard label="Loan outstanding" value={currency(society?.total_loan_outstanding)} accent={colors.red} />
      </View>
      <View style={styles.panel}>
        <View style={styles.panelHeading}>
          <Text style={styles.panelTitle}>This month</Text>
          <Text style={styles.panelCaption}>{monthLabel(new Date())}</Text>
        </View>
        <MetricRow label="Expected" value={currency(current?.total_expected)} />
        <MetricRow label="Collected" value={currency(current?.total_collected)} positive />
        <MetricRow label="Pending" value={currency(current?.total_pending)} />
        <MetricRow label="Members paid" value={`${current?.paid_count || 0} / ${current?.total_members || 0}`} />
        <Pressable accessibilityRole="button" onPress={onOpenCollections} style={styles.secondaryButton}>
          <Text style={styles.secondaryButtonText}>Open monthly register</Text>
          <Text style={styles.secondaryArrow}>›</Text>
        </Pressable>
      </View>
      <Text style={styles.footnote}>Pull down to refresh your society summary.</Text>
    </ScrollView>
  );
}

function MembersScreen() {
  const [members, setMembers] = useState<Member[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async (query: string, isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError('');
    try {
      const response = await api.get('/members/', { params: query.trim() ? { search: query.trim() } : {} });
      setMembers(response.data.members || []);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const timeout = setTimeout(() => void load(search), 250);
    return () => clearTimeout(timeout);
  }, [load, search]);

  return (
    <View style={styles.flex}>
      <View style={styles.listHeader}>
        <Text style={styles.sectionTitle}>Members</Text>
        <Text style={styles.listCount}>{members.length}</Text>
      </View>
      <TextInput
        accessibilityLabel="Search members"
        onChangeText={(value) => {
          setSearch(value);
        }}
        placeholder="Search name, ID, or phone"
        placeholderTextColor="#98a2b3"
        style={styles.searchInput}
        value={search}
      />
      {loading ? (
        <Loading />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void load(search)} />
      ) : (
        <ScrollView
          contentContainerStyle={styles.listContent}
          keyboardShouldPersistTaps="handled"
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(search, true)} />}
        >
          {members.length ? members.map((member) => <MemberCard key={member.id} member={member} />) : (
            <Text style={styles.emptyText}>No members found.</Text>
          )}
        </ScrollView>
      )}
    </View>
  );
}

function CollectionsScreen() {
  const [date, setDate] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [register, setRegister] = useState<Collection[]>([]);
  const [summary, setSummary] = useState<Record<string, number> | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<Collection | null>(null);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError('');
    try {
      const response = await api.get(`/collections/monthly/${date.getMonth() + 1}/${date.getFullYear()}`);
      setRegister(response.data.register || []);
      setSummary(response.data.summary || null);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
      setRegister([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [date]);

  useEffect(() => {
    const timeout = setTimeout(() => void load(), 0);
    return () => clearTimeout(timeout);
  }, [date, load]);

  const shiftMonth = (amount: number) => {
    setDate((previous) => new Date(previous.getFullYear(), previous.getMonth() + amount, 1));
  };

  const recordPayment = async (collection: Collection, amount: number, remarks: string) => {
    try {
      await api.post('/collections/record-payment', {
        collection_id: collection.collection_id,
        cash_received: amount,
        payment_date: localDateString(new Date()),
        remarks,
      });
      setSelected(null);
      await load(true);
    } catch (requestError) {
      Alert.alert('Payment not saved', getErrorMessage(requestError));
    }
  };

  return (
    <View style={styles.flex}>
      <View style={styles.monthSelector}>
        <Pressable accessibilityRole="button" onPress={() => shiftMonth(-1)} style={styles.monthArrow}>
          <Text style={styles.monthArrowText}>‹</Text>
        </Pressable>
        <Text style={styles.monthTitle}>{monthLabel(date)}</Text>
        <Pressable accessibilityRole="button" onPress={() => shiftMonth(1)} style={styles.monthArrow}>
          <Text style={styles.monthArrowText}>›</Text>
        </Pressable>
      </View>
      {summary ? (
        <View style={styles.collectionSummary}>
          <Text style={styles.summaryText}>Collected {currency(summary.total_collected)} of {currency(summary.total_expected)}</Text>
          <Text style={styles.summaryText}>{summary.pending_count || 0} pending</Text>
        </View>
      ) : null}
      {loading ? (
        <Loading />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : (
        <ScrollView
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} />}
        >
          {register.length ? register.map((item) => (
            <CollectionCard key={item.collection_id} collection={item} onRecord={() => setSelected(item)} />
          )) : <Text style={styles.emptyText}>No collection records for this month.</Text>}
        </ScrollView>
      )}
      <PaymentModal
        key={selected?.collection_id ?? 'closed'}
        collection={selected}
        onClose={() => setSelected(null)}
        onSave={async (amount, remarks) => {
          if (selected) await recordPayment(selected, amount, remarks);
        }}
      />
    </View>
  );
}

function PaymentModal({
  collection,
  onClose,
  onSave,
}: {
  collection: Collection | null;
  onClose: () => void;
  onSave: (amount: number, remarks: string) => Promise<void>;
}) {
  const [amount, setAmount] = useState(collection ? String(collection.cash_received || 0) : '');
  const [remarks, setRemarks] = useState(collection?.remarks || '');
  const [saving, setSaving] = useState(false);

  const save = async () => {
    const parsedAmount = Number(amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount < 0) {
      Alert.alert('Invalid amount', 'Enter a valid cash amount of zero or more.');
      return;
    }
    setSaving(true);
    try {
      await onSave(parsedAmount, remarks);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal animationType="slide" onRequestClose={onClose} transparent visible={Boolean(collection)}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.modalBackdrop}>
        <View style={styles.modalCard}>
          <View style={styles.modalHeading}>
            <View style={styles.flex}>
              <Text style={styles.modalTitle}>Record cash payment</Text>
              <Text style={styles.modalSubtitle}>{collection?.member_name} · Due {currency(collection?.total_amount)}</Text>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={styles.closeButton}>
              <Text style={styles.closeText}>×</Text>
            </Pressable>
          </View>
          <Text style={styles.inputLabel}>Total cash received (₹)</Text>
          <TextInput
            accessibilityLabel="Cash received"
            keyboardType="decimal-pad"
            onChangeText={setAmount}
            style={styles.input}
            value={amount}
          />
          <Text style={styles.inputLabel}>Remarks (optional)</Text>
          <TextInput
            accessibilityLabel="Payment remarks"
            onChangeText={setRemarks}
            style={styles.input}
            value={remarks}
          />
          <Pressable
            accessibilityRole="button"
            disabled={saving}
            onPress={() => void save()}
            style={[styles.primaryButton, saving && styles.disabledButton]}
          >
            {saving ? <ActivityIndicator color={colors.white} /> : <Text style={styles.primaryButtonText}>Save payment</Text>}
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function StatCard({ label, value, accent }: { label: string; value: string; accent: string }) {
  return (
    <View style={styles.statCard}>
      <View style={[styles.statAccent, { backgroundColor: accent }]} />
      <Text style={styles.statLabel}>{label}</Text>
      <Text numberOfLines={1} adjustsFontSizeToFit style={styles.statValue}>{value}</Text>
    </View>
  );
}

function MetricRow({ label, value, positive = false }: { label: string; value: string; positive?: boolean }) {
  return (
    <View style={styles.metricRow}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={[styles.metricValue, positive && { color: colors.green }]}>{value}</Text>
    </View>
  );
}

function MemberCard({ member }: { member: Member }) {
  const initials = member.full_name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
  return (
    <View style={styles.memberCard}>
      <View style={styles.avatar}><Text style={styles.avatarText}>{initials || '?'}</Text></View>
      <View style={styles.memberBody}>
        <View style={styles.memberHeading}>
          <Text numberOfLines={1} style={styles.memberName}>{member.full_name}</Text>
          <View style={[styles.statusDot, { backgroundColor: member.is_active ? colors.green : '#98a2b3' }]} />
        </View>
        <Text style={styles.memberMeta}>{member.member_id} · {member.mobile || 'No phone'}</Text>
        <Text style={styles.memberFinancial}>Pending {currency(member.total_pending)} · Loan {currency(member.remaining_loan)}</Text>
      </View>
    </View>
  );
}

function CollectionCard({ collection, onRecord }: { collection: Collection; onRecord: () => void }) {
  const paid = collection.payment_status === 'paid';
  return (
    <View style={styles.collectionCard}>
      <View style={styles.collectionHeading}>
        <View style={styles.flex}>
          <Text style={styles.memberName}>{collection.member_name}</Text>
          <Text style={styles.memberMeta}>{collection.member_code} · {collection.mobile || 'No phone'}</Text>
        </View>
        <Text style={[styles.paymentBadge, paid ? styles.paidBadge : collection.payment_status === 'partial' ? styles.partialBadge : styles.pendingBadge]}>
          {collection.payment_status || 'pending'}
        </Text>
      </View>
      <View style={styles.collectionAmounts}>
        <View><Text style={styles.amountLabel}>Due</Text><Text style={styles.amountValue}>{currency(collection.total_amount)}</Text></View>
        <View><Text style={styles.amountLabel}>Received</Text><Text style={[styles.amountValue, paid && { color: colors.green }]}>{currency(collection.cash_received)}</Text></View>
      </View>
      <Pressable accessibilityRole="button" onPress={onRecord} style={styles.recordButton}>
        <Text style={styles.recordButtonText}>{paid ? 'Update payment' : 'Record cash'}</Text>
      </Pressable>
    </View>
  );
}

function TabButton({ label, icon, active, onPress }: { label: string; icon: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="tab" accessibilityState={{ selected: active }} onPress={onPress} style={styles.tabButton}>
      <Text style={[styles.tabIcon, active && styles.activeTabText]}>{icon}</Text>
      <Text style={[styles.tabLabel, active && styles.activeTabText]}>{label}</Text>
    </Pressable>
  );
}

function Loading() {
  return <View style={styles.centered}><ActivityIndicator size="large" color={colors.navy} /></View>;
}

function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <View style={styles.centered}>
      <Text style={styles.errorTitle}>Could not load data</Text>
      <Text style={styles.errorMessage}>{message}</Text>
      <Pressable accessibilityRole="button" onPress={onRetry} style={styles.retryButton}>
        <Text style={styles.retryText}>Try again</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  app: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  loadingText: { marginTop: 14, color: colors.muted, fontSize: 14 },
  header: {
    backgroundColor: colors.navy,
    paddingHorizontal: 22,
    paddingTop: Platform.OS === 'android' ? 38 : 58,
    paddingBottom: 18,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  brand: { color: colors.white, fontSize: 19, fontWeight: '800', letterSpacing: 2 },
  headerSubtitle: { color: '#cad5e2', marginTop: 2, fontSize: 12 },
  signOut: { paddingVertical: 8, paddingHorizontal: 12, borderWidth: 1, borderColor: '#597087', borderRadius: 18 },
  signOutText: { color: colors.white, fontSize: 12, fontWeight: '600' },
  greeting: { paddingHorizontal: 22, paddingVertical: 18, backgroundColor: colors.white },
  greetingTitle: { color: colors.text, fontWeight: '700', fontSize: 20 },
  greetingSubtitle: { color: colors.muted, marginTop: 4, fontSize: 13 },
  screen: { flex: 1 },
  content: { padding: 18, paddingBottom: 28 },
  sectionTitle: { fontSize: 18, color: colors.text, fontWeight: '700', marginBottom: 15 },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  statCard: { backgroundColor: colors.white, borderRadius: 13, padding: 13, minHeight: 96, width: '48%', flexGrow: 1, overflow: 'hidden', borderWidth: 1, borderColor: colors.border },
  statAccent: { width: 28, height: 3, borderRadius: 2, marginBottom: 11 },
  statLabel: { color: colors.muted, fontSize: 12 },
  statValue: { color: colors.text, fontWeight: '700', fontSize: 18, marginTop: 7 },
  panel: { backgroundColor: colors.white, borderRadius: 14, padding: 16, marginTop: 16, borderWidth: 1, borderColor: colors.border },
  panelHeading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 7 },
  panelTitle: { color: colors.text, fontSize: 16, fontWeight: '700' },
  panelCaption: { color: colors.muted, fontSize: 12 },
  metricRow: { paddingVertical: 11, flexDirection: 'row', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: '#f0f2f5' },
  metricLabel: { color: colors.muted, fontSize: 13 },
  metricValue: { color: colors.text, fontSize: 13, fontWeight: '600' },
  secondaryButton: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 15, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 10, backgroundColor: '#edf2f7' },
  secondaryButtonText: { color: colors.navy, fontSize: 13, fontWeight: '700' },
  secondaryArrow: { color: colors.navy, fontSize: 21, lineHeight: 22 },
  footnote: { color: colors.muted, fontSize: 12, textAlign: 'center', marginTop: 18 },
  tabBar: { flexDirection: 'row', backgroundColor: colors.white, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 9, paddingBottom: Platform.OS === 'ios' ? 23 : 10 },
  tabButton: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3, minHeight: 48 },
  tabIcon: { color: colors.muted, fontSize: 19, fontWeight: '600' },
  tabLabel: { color: colors.muted, fontSize: 10, fontWeight: '500' },
  activeTabText: { color: colors.navy, fontWeight: '800' },
  loginPage: { flex: 1, backgroundColor: colors.background },
  loginContent: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  logoMark: { width: 62, height: 62, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.navy, alignSelf: 'center', marginBottom: 20 },
  logoMarkText: { color: colors.white, fontWeight: '800', fontSize: 30 },
  loginTitle: { color: colors.text, fontWeight: '800', fontSize: 26, textAlign: 'center' },
  loginSubtitle: { color: colors.muted, textAlign: 'center', marginTop: 7, marginBottom: 26, fontSize: 14 },
  loginCard: { padding: 19, borderRadius: 16, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border },
  inputLabel: { color: colors.text, fontWeight: '600', fontSize: 13, marginBottom: 8, marginTop: 8 },
  input: { minHeight: 48, borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: 13, color: colors.text, backgroundColor: colors.white, fontSize: 15, marginBottom: 12 },
  primaryButton: { minHeight: 49, backgroundColor: colors.navy, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginTop: 7 },
  primaryButtonText: { color: colors.white, fontWeight: '700', fontSize: 15 },
  disabledButton: { opacity: 0.65 },
  loginFooter: { textAlign: 'center', color: colors.muted, fontSize: 12, marginTop: 20 },
  listHeader: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, paddingTop: 18, gap: 9 },
  listCount: { color: colors.navy, fontWeight: '700', fontSize: 12, backgroundColor: '#e8eef5', paddingHorizontal: 9, paddingVertical: 4, borderRadius: 12, marginBottom: 15 },
  searchInput: { marginHorizontal: 18, marginBottom: 10, borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: 13, minHeight: 44, color: colors.text, backgroundColor: colors.white },
  listContent: { paddingHorizontal: 18, paddingBottom: 25 },
  memberCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, borderRadius: 13, padding: 13, marginBottom: 9 },
  avatar: { width: 43, height: 43, borderRadius: 15, backgroundColor: '#e8eef5', alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  avatarText: { color: colors.navy, fontWeight: '800', fontSize: 14 },
  memberBody: { flex: 1 },
  memberHeading: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  memberName: { color: colors.text, fontSize: 14, fontWeight: '700', flexShrink: 1 },
  statusDot: { width: 7, height: 7, borderRadius: 4 },
  memberMeta: { color: colors.muted, fontSize: 11, marginTop: 4 },
  memberFinancial: { color: colors.navy, fontSize: 11, marginTop: 7, fontWeight: '600' },
  emptyText: { color: colors.muted, textAlign: 'center', paddingVertical: 30, fontSize: 14 },
  monthSelector: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, paddingVertical: 15, backgroundColor: colors.white, borderBottomWidth: 1, borderColor: colors.border },
  monthArrow: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: '#edf2f7' },
  monthArrowText: { color: colors.navy, fontSize: 25, lineHeight: 27 },
  monthTitle: { color: colors.text, fontWeight: '700', fontSize: 16 },
  collectionSummary: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 18, paddingVertical: 11, backgroundColor: '#f9fafc', borderBottomWidth: 1, borderColor: colors.border },
  summaryText: { color: colors.muted, fontSize: 11, fontWeight: '600' },
  collectionCard: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, borderRadius: 13, padding: 14, marginTop: 10 },
  collectionHeading: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  paymentBadge: { overflow: 'hidden', paddingHorizontal: 9, paddingVertical: 5, borderRadius: 10, fontSize: 10, fontWeight: '700', textTransform: 'capitalize' },
  paidBadge: { color: colors.green, backgroundColor: '#e7f5ed' },
  pendingBadge: { color: colors.red, backgroundColor: '#fceaea' },
  partialBadge: { color: '#9b5b00', backgroundColor: '#fff3da' },
  collectionAmounts: { flexDirection: 'row', gap: 35, borderTopWidth: 1, borderColor: '#f0f2f5', marginTop: 13, paddingTop: 11 },
  amountLabel: { color: colors.muted, fontSize: 10 },
  amountValue: { color: colors.text, fontSize: 13, fontWeight: '700', marginTop: 3 },
  recordButton: { alignItems: 'center', justifyContent: 'center', marginTop: 13, paddingVertical: 10, borderRadius: 9, backgroundColor: '#edf2f7' },
  recordButtonText: { color: colors.navy, fontWeight: '700', fontSize: 12 },
  inlineError: { color: colors.red, fontSize: 12, marginBottom: 10 },
  errorTitle: { color: colors.text, fontWeight: '700', fontSize: 17 },
  errorMessage: { color: colors.muted, fontSize: 13, lineHeight: 19, textAlign: 'center', marginTop: 8 },
  retryButton: { marginTop: 16, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 9, backgroundColor: colors.navy },
  retryText: { color: colors.white, fontSize: 13, fontWeight: '700' },
  modalBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: '#10182888' },
  modalCard: { backgroundColor: colors.white, paddingHorizontal: 20, paddingTop: 20, paddingBottom: Platform.OS === 'ios' ? 35 : 22, borderTopLeftRadius: 20, borderTopRightRadius: 20 },
  modalHeading: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 14 },
  modalTitle: { color: colors.text, fontSize: 18, fontWeight: '700' },
  modalSubtitle: { color: colors.muted, fontSize: 12, marginTop: 5 },
  closeButton: { width: 32, height: 32, borderRadius: 10, backgroundColor: '#f0f2f5', alignItems: 'center', justifyContent: 'center' },
  closeText: { color: colors.muted, fontSize: 22, lineHeight: 24 },
});

export default App;
