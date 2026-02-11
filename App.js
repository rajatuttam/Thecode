import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Modal,
  TextInput,
  StatusBar,
  Platform,
  Alert,
  Animated,
  TouchableWithoutFeedback,
  KeyboardAvoidingView,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';

// Configure notification handler
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export default function App() {
  const [subscriptions, setSubscriptions] = useState([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    price: '',
    billingDate: new Date(),
    category: 'Entertainment',
  });
  const [showDatePicker, setShowDatePicker] = useState(false);
  const fadeAnim = new Animated.Value(0);

  useEffect(() => {
    requestPermissions();
    loadSubscriptions();
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 800,
      useNativeDriver: true,
    }).start();
  }, []);

  const requestPermissions = async () => {
    const { status } = await Notifications.requestPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission needed', 'Please enable notifications to receive reminders');
    }
  };

  const loadSubscriptions = async () => {
    try {
      const data = await AsyncStorage.getItem('subscriptions');
      if (data) {
        const parsed = JSON.parse(data);
        setSubscriptions(parsed.map(sub => ({
          ...sub,
          billingDate: new Date(sub.billingDate)
        })));
      }
    } catch (error) {
      console.error('Error loading subscriptions:', error);
    }
  };

  const saveSubscriptions = async (subs) => {
    try {
      await AsyncStorage.setItem('subscriptions', JSON.stringify(subs));
    } catch (error) {
      console.error('Error saving subscriptions:', error);
    }
  };

  const scheduleNotification = async (subscription) => {
    const threeDaysBefore = new Date(subscription.billingDate);
    threeDaysBefore.setDate(threeDaysBefore.getDate() - 3);
    
    if (threeDaysBefore > new Date()) {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: '💳 Upcoming Payment',
          body: `${subscription.name} will charge $${subscription.price} in 3 days`,
          data: { subscriptionId: subscription.id },
        },
        trigger: threeDaysBefore,
      });
    }
  };

  const cancelNotifications = async (subscriptionId) => {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    for (const notification of scheduled) {
      if (notification.content.data?.subscriptionId === subscriptionId) {
        await Notifications.cancelScheduledNotificationAsync(notification.identifier);
      }
    }
  };

  const handleAddEdit = async () => {
    if (!formData.name || !formData.price) {
      Alert.alert('Missing Info', 'Please fill in all fields');
      return;
    }

    const subscription = {
      id: editingId || Date.now().toString(),
      name: formData.name,
      price: parseFloat(formData.price),
      billingDate: formData.billingDate,
      category: formData.category,
      notificationId: null,
    };

    let newSubscriptions;
    if (editingId) {
      await cancelNotifications(editingId);
      newSubscriptions = subscriptions.map(sub => 
        sub.id === editingId ? subscription : sub
      );
    } else {
      newSubscriptions = [...subscriptions, subscription];
    }

    await scheduleNotification(subscription);
    setSubscriptions(newSubscriptions);
    await saveSubscriptions(newSubscriptions);
    
    closeModal();
  };

  const handleDelete = async (id) => {
    Alert.alert(
      'Delete Subscription',
      'Are you sure you want to delete this subscription?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await cancelNotifications(id);
            const newSubscriptions = subscriptions.filter(sub => sub.id !== id);
            setSubscriptions(newSubscriptions);
            await saveSubscriptions(newSubscriptions);
          },
        },
      ]
    );
  };

  const openModal = (subscription = null) => {
    if (subscription) {
      setEditingId(subscription.id);
      setFormData({
        name: subscription.name,
        price: subscription.price.toString(),
        billingDate: subscription.billingDate,
        category: subscription.category,
      });
    } else {
      setEditingId(null);
      setFormData({
        name: '',
        price: '',
        billingDate: new Date(),
        category: 'Entertainment',
      });
    }
    setModalVisible(true);
  };

  const closeModal = () => {
    setModalVisible(false);
    setEditingId(null);
    setShowDatePicker(false);
  };

  const getDaysUntilBilling = (billingDate) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const billing = new Date(billingDate);
    billing.setHours(0, 0, 0, 0);
    const diff = Math.ceil((billing - today) / (1000 * 60 * 60 * 24));
    return diff;
  };

  const getCategoryColor = (category) => {
    const colors = {
      Entertainment: ['#FF6B9D', '#C06C84'],
      Productivity: ['#4ECDC4', '#44A08D'],
      Health: ['#A8E6CF', '#56AB91'],
      Education: ['#FFD93D', '#F0B429'],
      Music: ['#B47AEA', '#8E54E9'],
      Other: ['#95E1D3', '#38ada9'],
    };
    return colors[category] || colors.Other;
  };

  const getTotalMonthly = () => {
    return subscriptions.reduce((sum, sub) => sum + sub.price, 0).toFixed(2);
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      <Animated.View style={[styles.content, { opacity: fadeAnim }]}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Subscriptions</Text>
          <Text style={styles.headerSubtitle}>
            ${getTotalMonthly()}/month
          </Text>
        </View>

          {/* Subscription Cards */}
          <ScrollView 
            style={styles.scrollView}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {subscriptions.length === 0 ? (
              <View style={styles.emptyState}>
                <Ionicons name="wallet-outline" size={64} color="rgba(255,255,255,0.3)" />
                <Text style={styles.emptyText}>No subscriptions yet</Text>
                <Text style={styles.emptySubtext}>Tap + to add your first one</Text>
              </View>
            ) : (
              subscriptions.map((sub) => {
                const daysUntil = getDaysUntilBilling(sub.billingDate);
                const isUrgent = daysUntil <= 3;
                
                return (
                  <TouchableOpacity
                    key={sub.id}
                    onPress={() => openModal(sub)}
                    onLongPress={() => handleDelete(sub.id)}
                    activeOpacity={0.8}
                  >
                    <View style={[
                      styles.card,
                      { backgroundColor: getCategoryColor(sub.category)[0] }
                    ]}>
                      <View style={styles.cardContent}>
                        <View style={styles.cardHeader}>
                          <Text style={styles.cardTitle}>{sub.name}</Text>
                          <Text style={styles.cardPrice}>${sub.price}</Text>
                        </View>
                        
                        <View style={styles.cardFooter}>
                          <View style={styles.categoryBadge}>
                            <Text style={styles.categoryText}>{sub.category}</Text>
                          </View>
                          <View style={[
                            styles.daysBadge,
                            isUrgent && styles.daysBadgeUrgent
                          ]}>
                            <Ionicons 
                              name={isUrgent ? "alert-circle" : "calendar-outline"} 
                              size={14} 
                              color="#fff" 
                            />
                            <Text style={styles.daysText}>
                              {daysUntil > 0 ? `${daysUntil}d` : 'Today'}
                            </Text>
                          </View>
                        </View>
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              })
            )}
            <View style={{ height: 100 }} />
          </ScrollView>

          {/* Add Button */}
          <TouchableOpacity
            style={styles.fab}
            onPress={() => openModal()}
            activeOpacity={0.8}
          >
            <Ionicons name="add" size={32} color="#fff" />
          </TouchableOpacity>
        </Animated.View>

        {/* Add/Edit Modal */}
        <Modal
          visible={modalVisible}
          animationType="slide"
          transparent={true}
          onRequestClose={closeModal}
        >
          <KeyboardAvoidingView 
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={{ flex: 1 }}
          >
            <TouchableWithoutFeedback onPress={closeModal}>
              <View style={styles.modalOverlay}>
                <TouchableWithoutFeedback onPress={(e) => e.stopPropagation()}>
                  <View style={styles.modalContent}>
                    <View style={styles.modalHeader}>
                      <Text style={styles.modalTitle}>
                        {editingId ? 'Edit Subscription' : 'New Subscription'}
                      </Text>
                      <TouchableOpacity onPress={closeModal}>
                        <Ionicons name="close" size={28} color="#fff" />
                      </TouchableOpacity>
                    </View>

                    <View style={styles.form}>
                      <TextInput
                        style={styles.input}
                        placeholder="Name (e.g., Netflix)"
                        placeholderTextColor="rgba(255,255,255,0.4)"
                        value={formData.name}
                        onChangeText={(text) => setFormData({ ...formData, name: text })}
                      />

                      <TextInput
                        style={styles.input}
                        placeholder="Price"
                        placeholderTextColor="rgba(255,255,255,0.4)"
                        keyboardType="decimal-pad"
                        value={formData.price}
                        onChangeText={(text) => setFormData({ ...formData, price: text })}
                      />

                      <TouchableOpacity
                        style={styles.dateButton}
                        onPress={() => setShowDatePicker(true)}
                      >
                        <Text style={styles.dateButtonText}>
                          Billing Date: {formData.billingDate.toLocaleDateString()}
                        </Text>
                        <Ionicons name="calendar-outline" size={20} color="#fff" />
                      </TouchableOpacity>

                      {showDatePicker && (
                        <DateTimePicker
                          value={formData.billingDate}
                          mode="date"
                          display="default"
                          onChange={(event, selectedDate) => {
                            setShowDatePicker(Platform.OS === 'ios');
                            if (selectedDate) {
                              setFormData({ ...formData, billingDate: selectedDate });
                            }
                          }}
                        />
                      )}

                      <Text style={styles.label}>Category</Text>
                      <ScrollView 
                        horizontal 
                        showsHorizontalScrollIndicator={false}
                        style={styles.categoryScroll}
                      >
                        {['Entertainment', 'Productivity', 'Health', 'Education', 'Music', 'Other'].map((cat) => (
                          <TouchableOpacity
                            key={cat}
                            style={[
                              styles.categoryButton,
                              formData.category === cat && {
                                backgroundColor: getCategoryColor(cat)[0]
                              }
                            ]}
                            onPress={() => setFormData({ ...formData, category: cat })}
                          >
                            <Text style={[
                              styles.categoryButtonText,
                              formData.category === cat && styles.categoryButtonTextActive
                            ]}>
                              {cat}
                            </Text>
                          </TouchableOpacity>
                        ))}
                      </ScrollView>

                      <TouchableOpacity
                        style={styles.saveButton}
                        onPress={handleAddEdit}
                      >
                        <Text style={styles.saveButtonText}>
                          {editingId ? 'Update' : 'Add'} Subscription
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </KeyboardAvoidingView>
  </Modal>
</View>
);
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F0F1E',
  },
  content: {
    flex: 1,
    paddingTop: Platform.OS === 'ios' ? 60 : 40,
  },
  header: {
    paddingHorizontal: 24,
    marginBottom: 24,
  },
  headerTitle: {
    fontSize: 42,
    fontWeight: '800',
    color: '#fff',
    letterSpacing: -1,
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 18,
    color: 'rgba(255,255,255,0.6)',
    fontWeight: '600',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 24,
  },
  card: {
    marginBottom: 16,
    borderRadius: 16,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 5,
  },
  cardContent: {
    gap: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#fff',
    flex: 1,
  },
  cardPrice: {
    fontSize: 26,
    fontWeight: '800',
    color: '#fff',
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  categoryBadge: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  categoryText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#fff',
  },
  daysBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    gap: 4,
  },
  daysBadgeUrgent: {
    backgroundColor: 'rgba(255,107,107,0.4)',
  },
  daysText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#fff',
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 80,
  },
  emptyText: {
    fontSize: 20,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.6)',
    marginTop: 16,
  },
  emptySubtext: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.4)',
    marginTop: 8,
  },
  fab: {
    position: 'absolute',
    bottom: 32,
    right: 24,
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#FF6B9D',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#1A1A2E',
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    padding: 24,
    paddingBottom: Platform.OS === 'ios' ? 40 : 24,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  modalTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: '#fff',
  },
  form: {
    gap: 16,
  },
  input: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 16,
    padding: 16,
    fontSize: 16,
    color: '#fff',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  dateButton: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 16,
    padding: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  dateButtonText: {
    fontSize: 16,
    color: '#fff',
  },
  label: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
    marginTop: 8,
  },
  categoryScroll: {
    marginBottom: 8,
  },
  categoryButton: {
    marginRight: 8,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  categoryButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.6)',
  },
  categoryButtonTextActive: {
    color: '#fff',
  },
  saveButton: {
    borderRadius: 16,
    backgroundColor: '#4ECDC4',
    padding: 18,
    alignItems: 'center',
    marginTop: 8,
  },
  saveButtonText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#fff',
  },
});
