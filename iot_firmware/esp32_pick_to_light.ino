/*
 * ======================================================================================
 * CAPSTONE SMART WAREHOUSE - INDUSTRIAL IOT PICK-TO-LIGHT SYSTEM
 * Microcontroller : ESP32 30-Pin Dev Board
 * Focus Hardware  : 5 Active Racks (Rak 5, 6, 7, 8, 9)
 * Actuators       : 5x LED 5mm + 5x Active Buzzer 5V 10mm (Dual Audio-Visual Feedback)
 * Fitur Khusus    : 100% SINKRONISASI KEDIP LED & BUNYI BUZZER ("titt.. titt.. titt..")
 * Penguat Sinyal  : GPIO_DRIVE_CAP_3 (40mA Max Drive Strength) + Reset Sirkuit DAC
 * Pin Mirror      : Buzzer Rak 5 -> D26 + D21 (Mirror) | Buzzer Rak 6 -> D27 + D22 (Mirror)
 * Protocol        : Direct USB Serial UART 115200 Baud (Non-Blocking Zero-Deadlock)
 * ======================================================================================
 * PEMETAAN PIN HARDWARE:
 * - Rak 5 (Slot 05): LED = GPIO 25 | Buzzer = GPIO 26 (Mirror: GPIO 21)
 * - Rak 6 (Slot 06): LED = GPIO 33 | Buzzer = GPIO 27 (Mirror: GPIO 22)
 * - Rak 7 (Slot 07): LED = GPIO 32 | Buzzer = GPIO 14
 * - Rak 8 (Slot 08): LED = GPIO 16 | Buzzer = GPIO 18
 * - Rak 9 (Slot 09): LED = GPIO 17 | Buzzer = GPIO 19
 * Status Heartbeat: Onboard Blue LED = GPIO 2 (Sinkron Kedip)
 * ======================================================================================
 */

#include "driver/gpio.h"

struct RackConfig {
  int rackNum;
  int ledPin;
  int buzzerPin;
  const char* slotCode;
};

const int NUM_RACKS = 5;
const RackConfig RACKS[NUM_RACKS] = {
  {5, 25, 26, "05"},
  {6, 33, 27, "06"},
  {7, 32, 14, "07"},
  {8, 16, 18, "08"},
  {9, 17, 19, "09"}
};

// Pin Mirror Cadangan untuk Buzzer Rak 5 dan Rak 6
const int BUZZER_MIRROR_RAK5 = 21; // D21 (Mirror Buzzer Rak 5)
const int BUZZER_MIRROR_RAK6 = 22; // D22 (Mirror Buzzer Rak 6)

const int ONBOARD_LED = 2;

// Seluruh pin aktuator untuk inisialisasi & proteksi drive strength
const int ALL_PINS[] = {25, 26, 33, 27, 32, 14, 16, 18, 17, 19, 21, 22, 13, 2};
const int TOTAL_PINS = sizeof(ALL_PINS) / sizeof(ALL_PINS[0]);

// ======================================================================================
// STATE MACHINE SINKRONISASI NON-BLOCKING (LED + BUZZER SINKRON 100%)
// ======================================================================================
int activeRackIndex = -1; // -1 = OFF, 0..4 = Rak 5..9
unsigned long activeStartTime = 0;
const unsigned long AUTO_OFF_TIMEOUT_MS = 1800000; // 30 Menit Safety Timer

// Pola Siklus Sinkron:
// Ketukan 1 : 0   - 140ms  -> ON  (LED HIGH + Buzzer HIGH)
// Jeda 1    : 140 - 260ms  -> OFF (LED LOW  + Buzzer LOW)
// Ketukan 2 : 260 - 400ms  -> ON  (LED HIGH + Buzzer HIGH)
// Jeda 2    : 400 - 520ms  -> OFF (LED LOW  + Buzzer LOW)
// Ketukan 3 : 520 - 660ms  -> ON  (LED HIGH + Buzzer HIGH)
// Jeda Jeda : 660 - 1150ms -> OFF (LED LOW  + Buzzer LOW)
// Total Siklus = 1150 ms
const unsigned long SYNC_CYCLE_MS = 1150;

// ======================================================================================
// FUNGSI KONTROL AKTUATOR SINKRON
// ======================================================================================
void turnOffAllActuators() {
  for (int i = 0; i < NUM_RACKS; i++) {
    digitalWrite(RACKS[i].ledPin, LOW);
    digitalWrite(RACKS[i].buzzerPin, LOW);
  }
  digitalWrite(BUZZER_MIRROR_RAK5, LOW);
  digitalWrite(BUZZER_MIRROR_RAK6, LOW);
  digitalWrite(ONBOARD_LED, LOW);
  for (int i = 0; i < TOTAL_PINS; i++) {
    digitalWrite(ALL_PINS[i], LOW);
  }
  activeRackIndex = -1;
}

void activateRack(int rackIndex) {
  if (rackIndex < 0 || rackIndex >= NUM_RACKS) return;

  // ATURAN MUTLAK: Padamkan SELURUH aktuator lama terlebih dahulu
  turnOffAllActuators();

  activeRackIndex = rackIndex;
  activeStartTime = millis();

  // Langsung aktifkan fase awal (Ketukan 1: HIGH)
  digitalWrite(RACKS[rackIndex].ledPin, HIGH);
  digitalWrite(RACKS[rackIndex].buzzerPin, HIGH);
  digitalWrite(ONBOARD_LED, HIGH);

  if (RACKS[rackIndex].rackNum == 5) {
    digitalWrite(BUZZER_MIRROR_RAK5, HIGH);
  } else if (RACKS[rackIndex].rackNum == 6) {
    digitalWrite(BUZZER_MIRROR_RAK6, HIGH);
  }
}

// Update ritme sinkron LED + Buzzer menggunakan non-blocking millis()
void updateSyncPattern() {
  if (activeRackIndex < 0 || activeRackIndex >= NUM_RACKS) {
    return;
  }

  unsigned long elapsed = millis() - activeStartTime;
  unsigned long cycleProgress = elapsed % SYNC_CYCLE_MS;

  // Evaluasi status sinkron (HIGH = LED & Buzzer Aktif Bersama)
  bool syncState = false;
  if (cycleProgress < 140) {
    syncState = true;
  } else if (cycleProgress >= 260 && cycleProgress < 400) {
    syncState = true;
  } else if (cycleProgress >= 520 && cycleProgress < 660) {
    syncState = true;
  } else {
    syncState = false;
  }

  int targetLed = RACKS[activeRackIndex].ledPin;
  int targetBuzzer = RACKS[activeRackIndex].buzzerPin;

  // Terapkan state sinkron ke LED dan Buzzer
  digitalWrite(targetLed, syncState ? HIGH : LOW);
  digitalWrite(targetBuzzer, syncState ? HIGH : LOW);
  digitalWrite(ONBOARD_LED, syncState ? HIGH : LOW);

  // Cermin ke pin cadangan untuk Rak 5 & 6
  if (RACKS[activeRackIndex].rackNum == 5) {
    digitalWrite(BUZZER_MIRROR_RAK5, syncState ? HIGH : LOW);
  } else if (RACKS[activeRackIndex].rackNum == 6) {
    digitalWrite(BUZZER_MIRROR_RAK6, syncState ? HIGH : LOW);
  }
}

// Self-Test saat boot: Nyalakan LED + Buzzer berurutan dari Rak 5 s/d 9 (140ms per rak)
void runBootSelfTest() {
  Serial.println("[BOOT] Menjalankan Self-Test Sinkron 5 Rak (Rak 5 -> Rak 9)...");
  for (int i = 0; i < NUM_RACKS; i++) {
    digitalWrite(RACKS[i].ledPin, HIGH);
    digitalWrite(RACKS[i].buzzerPin, HIGH);
    digitalWrite(ONBOARD_LED, HIGH);

    if (RACKS[i].rackNum == 5) digitalWrite(BUZZER_MIRROR_RAK5, HIGH);
    if (RACKS[i].rackNum == 6) digitalWrite(BUZZER_MIRROR_RAK6, HIGH);

    delay(140);

    digitalWrite(RACKS[i].ledPin, LOW);
    digitalWrite(RACKS[i].buzzerPin, LOW);
    digitalWrite(ONBOARD_LED, LOW);

    if (RACKS[i].rackNum == 5) digitalWrite(BUZZER_MIRROR_RAK5, LOW);
    if (RACKS[i].rackNum == 6) digitalWrite(BUZZER_MIRROR_RAK6, LOW);

    delay(80);
  }
  turnOffAllActuators();
  Serial.println("[BOOT] Self-Test Selesai. Seluruh pin diperkuat ke GPIO_DRIVE_CAP_3.");
}

// Mencari indeks rak berdasarkan nomor rak (5..9)
int findRackIndex(int rackNum) {
  for (int i = 0; i < NUM_RACKS; i++) {
    if (RACKS[i].rackNum == rackNum) {
      return i;
    }
  }
  int mappedNum = 5 + ((rackNum - 1) % 5);
  for (int i = 0; i < NUM_RACKS; i++) {
    if (RACKS[i].rackNum == mappedNum) {
      return i;
    }
  }
  return 0;
}

// ======================================================================================
// PARSER SERIAL COMMANDS
// ======================================================================================
void handleSerialCommands() {
  while (Serial.available() > 0) {
    String cmd = Serial.readStringUntil('\n');
    cmd.trim();
    if (cmd.length() == 0) continue;

    String upperCmd = cmd;
    upperCmd.toUpperCase();

    // Perintah: ON:<nomor_rak> (contoh: ON:5, ON:6, ON:7, ON:8, ON:9)
    if (upperCmd.startsWith("ON:")) {
      int num = cmd.substring(3).toInt();
      int idx = findRackIndex(num);
      activateRack(idx);
      Serial.printf("[ESP32_ACK] LAMP_AND_BUZZER_ON:%d LED_GPIO:%d BUZZER_GPIO:%d\n",
                    RACKS[idx].rackNum, RACKS[idx].ledPin, RACKS[idx].buzzerPin);
      Serial.flush();
    }
    // Perintah: LIGHT:<indeks> atau RACK:<nomor>
    else if (upperCmd.startsWith("LIGHT:") || upperCmd.startsWith("RACK:") || upperCmd.startsWith("LED:")) {
      int val = cmd.substring(cmd.indexOf(':') + 1).toInt();
      int idx = (val >= 5 && val <= 9) ? findRackIndex(val) : findRackIndex(val + 1);
      activateRack(idx);
      Serial.printf("[ESP32_ACK] LAMP_AND_BUZZER_ON:%d LED_GPIO:%d BUZZER_GPIO:%d\n",
                    RACKS[idx].rackNum, RACKS[idx].ledPin, RACKS[idx].buzzerPin);
      Serial.flush();
    }
    // Perintah: OFF / CLEAR / PADAM
    else if (upperCmd == "OFF" || upperCmd == "CLEAR" || upperCmd == "PADAM") {
      turnOffAllActuators();
      Serial.println("[ESP32_ACK] ALL_OFF");
      Serial.println("[ESP32_ACK] ALL_LAMPS_OFF");
      Serial.flush();
    }
    // Perintah: PING
    else if (upperCmd == "PING") {
      Serial.println("[ESP32_ACK] PONG");
      Serial.flush();
    }
    // Perintah: STATUS
    else if (upperCmd == "STATUS") {
      if (activeRackIndex >= 0) {
        Serial.printf("[ESP32_STATUS] ACTIVE:1 RACK:%d LED_GPIO:%d BUZZER_GPIO:%d SYNC:1\n",
                      RACKS[activeRackIndex].rackNum,
                      RACKS[activeRackIndex].ledPin,
                      RACKS[activeRackIndex].buzzerPin);
      } else {
        Serial.println("[ESP32_STATUS] ACTIVE:0 RACK:0 LED_GPIO:0 BUZZER_GPIO:0 SYNC:0");
      }
      Serial.flush();
    }
    // Perintah: TEST / SWEEP
    else if (upperCmd == "TEST" || upperCmd == "SWEEP") {
      runBootSelfTest();
      Serial.println("[ESP32_ACK] TEST_DONE");
      Serial.flush();
    }
  }
}

// ======================================================================================
// SETUP
// ======================================================================================
void setup() {
  Serial.begin(115200);
  delay(100);

  // Inisialisasi seluruh pin aktuator dengan penguatan arus maksimal GPIO_DRIVE_CAP_3
  for (int i = 0; i < TOTAL_PINS; i++) {
    int p = ALL_PINS[i];
    gpio_reset_pin((gpio_num_t)p); // Melepaskan fungsi analog/DAC/RTC bawaan
    pinMode(p, OUTPUT);
    digitalWrite(p, LOW);
    gpio_set_drive_capability((gpio_num_t)p, GPIO_DRIVE_CAP_3); // Arus dorong maksimal 40mA
  }

  // Self-Test Sinkron 5 Rak
  runBootSelfTest();

  Serial.println("\nREADY_FOR_SERIAL_COMMANDS");
  Serial.println("ESP32_SYNC_5_RACK_INITIALIZED_WITH_DRIVE_CAP_3");
  Serial.flush();
}

// ======================================================================================
// LOOP UTAMA
// ======================================================================================
void loop() {
  // 1. Eksekusi Perintah Serial (Respon instan < 1 ms)
  handleSerialCommands();

  // 2. Non-blocking update kedip LED dan bunyi Buzzer 100% sinkron
  updateSyncPattern();

  // 3. Safety Timeout: Auto-off jika aktif > 30 menit
  if (activeRackIndex != -1 && (millis() - activeStartTime > AUTO_OFF_TIMEOUT_MS)) {
    turnOffAllActuators();
    Serial.println("[ESP32_NOTICE] AUTO_OFF_TIMEOUT");
    Serial.flush();
  }

  // 4. Non-blocking yield
  delay(2);
}
