import { useEffect, useRef, useState } from "react";
import { View, Text, StyleSheet, Alert, KeyboardAvoidingView, Platform } from "react-native";
import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { TopBar } from "@/components/TopBar";
import { Screen } from "@/components/Screen";
import { Card } from "@/components/Card";
import { Input } from "@/components/Input";
import { SelectField } from "@/components/SelectField";
import { Button } from "@/components/Button";
import { api, getErrorMessage } from "@/lib/api";
import { useAssignmentDetail } from "@/hooks/useAssignments";
import { colors } from "@/theme/colors";
import type { RootStackParamList } from "@/navigation/types";

interface VehicleType {
  id: number;
  name: string;
}

export default function StartInstallationScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, "StartInstallation">>();
  const insets = useSafeAreaInsets();
  const { id } = route.params;
  const [isSaving, setIsSaving] = useState(false);
  const [vehicleTypes, setVehicleTypes] = useState<VehicleType[]>([]);
  const { detail } = useAssignmentDetail(id);

  useEffect(() => {
    api
      .get("/api/technician/vehicle-types")
      .then((res) => setVehicleTypes(res.data?.vehicle_types || []))
      .catch(() => setVehicleTypes([]));
  }, []);

  const [form, setForm] = useState({
    vehicleNumber: "",
    chassisNumber: "",
    engineNumber: "",
    vehicleType: "",
  });
  // Coming back via Continue Installation: show what's already saved.
  const prefilled = useRef(false);
  useEffect(() => {
    if (prefilled.current || !detail || !vehicleTypes.length) return;
    prefilled.current = true;
    const saved = detail.installation;
    const vehicle = detail.vehicle;
    const typeId = saved?.vehicle_type_id ?? vehicle?.vehicle_type_id;
    setForm({
      vehicleNumber: saved?.registration_no || vehicle?.registration_no || "",
      chassisNumber: saved?.chassis_no || vehicle?.chassis_no || "",
      engineNumber: saved?.engine_no || vehicle?.engine_no || "",
      vehicleType: vehicleTypes.find((v) => v.id === typeId)?.name || "",
    });
  }, [detail, vehicleTypes]);

  // Defensive guard against reaching this screen for a job that's already
  // done - the wizard is locked once Completed (see InstallationFormScreen).
  if (detail?.assignment?.status === "Completed") {
    navigation.replace("AssignmentDetails", { id });
    return null;
  }

  const handleNext = async () => {
    if (!form.vehicleNumber.trim() || !form.vehicleType) {
      Alert.alert("Please fill in all required fields");
      return;
    }
    const selectedType = vehicleTypes.find((v) => v.name === form.vehicleType);
    setIsSaving(true);
    try {
      // Start Installation itself already ran on the previous screen
      // (InstallationProgressScreen.tsx - flips status, fires the
      // recharge); this is just the first wizard step's save, same PATCH
      // every later step uses.
      await api.patch(`/api/technician/assignments/${id}/installation`, {
        registration_no: form.vehicleNumber.trim(),
        chassis_no: form.chassisNumber.trim() || null,
        engine_no: form.engineNumber.trim() || null,
        vehicle_type_id: selectedType?.id,
      });
      navigation.navigate("InstallationForm", { id });
    } catch (err: any) {
      Alert.alert(getErrorMessage(err, "Failed to start installation"));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <View style={{ flex: 1 }}>
      <TopBar title="Start Installation" onBack={() => navigation.goBack()} />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={insets.top}
      >
        <Screen style={{ paddingBottom: 100 }}>
          <Card style={{ gap: 16 }}>
            <View>
              <Text style={styles.cardTitle}>Enter Vehicle Information</Text>
              <Text style={styles.hint}>
                All fields marked with <Text style={{ color: colors.rose500 }}>*</Text> are required
              </Text>
            </View>

            <Input
              label="Vehicle Number"
              required
              placeholder="Example: DHAKA METRO-GA-12-3456"
              value={form.vehicleNumber}
              onChangeText={(v) => setForm((f) => ({ ...f, vehicleNumber: v }))}
            />
            <Input
              label="Chassis Number"
              placeholder="Enter chassis number"
              value={form.chassisNumber}
              onChangeText={(v) => setForm((f) => ({ ...f, chassisNumber: v }))}
            />
            <Input
              label="Engine Number"
              placeholder="Enter engine number"
              value={form.engineNumber}
              onChangeText={(v) => setForm((f) => ({ ...f, engineNumber: v }))}
            />
            <SelectField
              label="Vehicle Type"
              required
              placeholder="Select vehicle type"
              options={vehicleTypes.map((v) => v.name)}
              value={form.vehicleType}
              onChange={(v) => setForm((f) => ({ ...f, vehicleType: v }))}
            />
          </Card>
        </Screen>

        <View style={[styles.stickyCta, { paddingBottom: insets.bottom + 10 }]}>
          <Button onPress={handleNext} disabled={isSaving}>
            {isSaving ? "Saving..." : "Next"}
          </Button>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  cardTitle: { fontSize: 15, fontWeight: "700", color: colors.slate800 },
  hint: { fontSize: 11, color: colors.slate400, marginTop: 3 },
  stickyCta: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.white,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.slate200,
    padding: 12,
  },
});
