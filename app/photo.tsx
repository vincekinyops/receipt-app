import React, { useState, useRef, useEffect, useLayoutEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Dimensions,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Image as RNImage,
} from "react-native";
import { CameraView, CameraType, useCameraPermissions } from "expo-camera";
import * as MediaLibrary from "expo-media-library";
import * as Haptics from "expo-haptics";
import * as Location from "expo-location";
import * as ImageManipulator from "expo-image-manipulator";
import { useAppStore } from "../lib/store";
import { useNavigation } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { GestureHandlerRootView, PanGestureHandler } from "react-native-gesture-handler";
import Toast from "react-native-toast-message";

const RECEIPT_ALBUM_NAME = "Receipt App";
const { width, height } = Dimensions.get("window");

export default function Photo() {
  // Camera state
  const [facing, setFacing] = useState<CameraType>("back");
  const [permission, requestPermission] = useCameraPermissions();
  const [mediaLibraryPermission, setMediaLibraryPermission] = useState<boolean | null>(null);
  const [pictureSize, setPictureSize] = useState<any>(null);
  const [zoom, setZoom] = useState(0);
  const [flashMode, setFlashMode] = useState<"off" | "on">("off");
  const cameraRef = useRef<CameraView>(null);

  // Store hooks
  const triggerRefresh = useAppStore((state: any) => state.triggerRefresh);
  const soundEnabled = useAppStore((state: any) => state.soundEnabled);
  const setPhotoMetadata = useAppStore((state: any) => state.setPhotoMetadata);
  const theme = useAppStore((state: any) => state.theme);

  const isDark = theme === "dark";
  const colors = {
    background: isDark ? "#000000" : "#FFFFFF",
    text: isDark ? "#FFFFFF" : "#000000",
    textSecondary: isDark ? "#A0A0A0" : "#666666",
    border: isDark ? "#38383A" : "#E5E5EA",
    cardBackground: isDark ? "#1C1C1E" : "#F5F5F5",
  };

  const styles = createStyles(colors);

  // Title and location state
  const [titleModalVisible, setTitleModalVisible] = useState(false);
  const [photoTitle, setPhotoTitle] = useState("");
  const [currentPhotoId, setCurrentPhotoId] = useState<string>("");
  const [currentLocation, setCurrentLocation] = useState("Detecting location...");
  const [isLoadingLocation, setIsLoadingLocation] = useState(false);
  
  // Crop state
  const [cropModalVisible, setCropModalVisible] = useState(false);
  const [capturedImageUri, setCapturedImageUri] = useState<string>("");
  const [isCropping, setIsCropping] = useState(false);
  const [cropArea, setCropArea] = useState({
    x: width * 0.05,
    y: height * 0.1,
    width: width * 0.9,
    height: height * 0.8,
  });
  const [imageSize, setImageSize] = useState({ width: 0, height: 0 });

  const navigation = useNavigation();

  useEffect(() => {
    requestMediaLibraryPermission();
    requestLocationPermission();
  }, []);

  const requestMediaLibraryPermission = async () => {
    const { status } = await MediaLibrary.requestPermissionsAsync();
    setMediaLibraryPermission(status === "granted");
  };

  const requestLocationPermission = async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status === "granted") {
      getCurrentLocation();
    } else {
      setCurrentLocation("Location permission denied");
    }
  };

  const getCurrentLocation = async () => {
    try {
      setIsLoadingLocation(true);
      const location = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const { latitude, longitude } = location.coords;
      
      // Reverse geocode to get address
      const reverseGeocode = await Location.reverseGeocodeAsync({
        latitude,
        longitude,
      });
      
      if (reverseGeocode.length > 0) {
        const address = reverseGeocode[0];
        const locationString = `${address.city || address.street || "Unknown"}, ${address.region || ""}`.trim();
        setCurrentLocation(locationString);
      } else {
        setCurrentLocation(`${latitude.toFixed(4)}, ${longitude.toFixed(4)}`);
      }
    } catch (error) {
      console.error("Error getting location:", error);
      setCurrentLocation("Unable to detect location");
    } finally {
      setIsLoadingLocation(false);
    }
  };

  // Get the highest resolution camera size for best quality
  useEffect(() => {
    (async () => {
      try {
        if (cameraRef.current) {
          const availableSizes = await cameraRef.current.getAvailablePictureSizesAsync();
          if (availableSizes && availableSizes.length > 0) {
            console.log("Available camera sizes:", availableSizes);

            // Try to find 1920x1080 or "High" quality
            let selectedSize = availableSizes[0];

            for (const size of availableSizes) {
              if (size === "1920x1080" || size === "High") {
                selectedSize = size;
                console.log("Found preferred size:", size);
                break;
              }
            }

            // If not found, use the highest resolution available
            if (
              selectedSize === availableSizes[0] &&
              availableSizes[0] !== "1920x1080" &&
              availableSizes[0] !== "High"
            ) {
              selectedSize = availableSizes[availableSizes.length - 1];
              console.log("Preferred size not found, using highest:", selectedSize);
            }

            console.log("Camera picture size selected:", selectedSize);
            setPictureSize(selectedSize);
          }
        }
      } catch (error) {
        console.error("Error getting camera picture sizes:", error);
      }
    })();
  }, [permission?.granted]);

  // Set up navbar with flash and flip buttons
  useLayoutEffect(() => {
    const iconColor = isDark ? "#FFFFFF" : "#000000";
    navigation.setOptions({
      headerLeft: () => (
        <TouchableOpacity onPress={toggleFlash} style={{ marginLeft: 15 }}>
          <Ionicons 
            name={flashMode === "on" ? "flash" : "flash-off-outline"} 
            size={24} 
            color={iconColor} 
          />
        </TouchableOpacity>
      ),
      headerRight: () => (
        <TouchableOpacity onPress={toggleCameraFacing} style={{ marginRight: 15 }}>
          <Ionicons name="camera-reverse-outline" size={24} color={iconColor} />
        </TouchableOpacity>
      ),
    });
  }, [navigation, isDark, flashMode]);

  const toggleFlash = () => {
    setFlashMode((current) => (current === "off" ? "on" : "off"));
  };

  const toggleCameraFacing = () => {
    setFacing((current) => (current === "back" ? "front" : "back"));
  };

  // Zoom controls
  const handleZoomIn = () => {
    setZoom((prev) => Math.min(prev + 0.05, 1));
  };

  const handleZoomOut = () => {
    setZoom((prev) => Math.max(prev - 0.05, 0));
  };

  const playClickSound = async () => {
    try {
      console.log("Playing click sound...");
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      console.log("Click sound played successfully");
    } catch (error) {
      console.error("Error playing sound:", error);
    }
  };

  const takePicture = async () => {
    if (cameraRef.current) {
      try {
        const photo = await cameraRef.current.takePictureAsync({
          quality: 1.0,
          base64: false,
        });

        console.log("Sound enabled:", soundEnabled);
        if (soundEnabled) {
          console.log("Triggering sound playback...");
          playClickSound();
        }

        // Get image dimensions
        RNImage.getSize(photo.uri, (imgWidth: number, imgHeight: number) => {
          setImageSize({ width: imgWidth, height: imgHeight });
          
          // Initialize crop area (10% margin on all sides)
          const margin = 0.1;
          setCropArea({
            x: imgWidth * margin,
            y: imgHeight * margin,
            width: imgWidth * (1 - 2 * margin),
            height: imgHeight * (1 - 2 * margin),
          });
        });

        // Show crop modal instead of saving directly
        setCapturedImageUri(photo.uri);
        setCropModalVisible(true);
      } catch (error) {
        console.error("Error taking picture:", error);
        Alert.alert("Error", "Failed to take picture. Please try again.");
      }
    }
  };

  const handleCropImage = async () => {
    if (!capturedImageUri) return;

    try {
      setIsCropping(true);

      // Use the user-defined crop area
      const imageInfo = await ImageManipulator.manipulateAsync(
        capturedImageUri,
        [
          {
            crop: {
              originX: Math.round(cropArea.x),
              originY: Math.round(cropArea.y),
              width: Math.round(cropArea.width),
              height: Math.round(cropArea.height),
            },
          },
        ],
        {
          compress: 0.9,
          format: ImageManipulator.SaveFormat.JPEG,
        }
      );

      // Save cropped image
      await saveCroppedImage(imageInfo.uri);
    } catch (error) {
      console.error("Error cropping image:", error);
      Alert.alert("Error", "Failed to crop image. Using original.");
      // Fallback to original image if crop fails
      await saveCroppedImage(capturedImageUri);
    }
  };

  const handleSkipCrop = async () => {
    // Save without cropping
    if (capturedImageUri) {
      await saveCroppedImage(capturedImageUri);
    }
  };

  const handleCornerDrag = (corner: string) => (event: any) => {
    const { translationX, translationY } = event.nativeEvent;
    
    setCropArea((prev) => {
      const newArea = { ...prev };
      
      // Calculate the scale factor based on how the image is displayed
      // The image uses contentFit="contain" so we need to account for that
      const imageAspectRatio = imageSize.width / imageSize.height;
      const screenAspectRatio = width / height;
      
      let displayWidth, displayHeight, offsetX = 0, offsetY = 0;
      
      if (imageAspectRatio > screenAspectRatio) {
        // Image is wider than screen
        displayWidth = width;
        displayHeight = width / imageAspectRatio;
        offsetY = (height - displayHeight) / 2;
      } else {
        // Image is taller than screen
        displayHeight = height;
        displayWidth = height * imageAspectRatio;
        offsetX = (width - displayWidth) / 2;
      }
      
      const scaleX = imageSize.width / displayWidth;
      const scaleY = imageSize.height / displayHeight;

      switch (corner) {
        case 'topLeft':
          newArea.x = Math.max(0, prev.x + translationX * scaleX);
          newArea.y = Math.max(0, prev.y + translationY * scaleY);
          newArea.width = Math.max(50, prev.width - translationX * scaleX);
          newArea.height = Math.max(50, prev.height - translationY * scaleY);
          break;
        case 'topRight':
          newArea.y = Math.max(0, prev.y + translationY * scaleY);
          newArea.width = Math.max(50, prev.width + translationX * scaleX);
          newArea.height = Math.max(50, prev.height - translationY * scaleY);
          break;
        case 'bottomLeft':
          newArea.x = Math.max(0, prev.x + translationX * scaleX);
          newArea.width = Math.max(50, prev.width - translationX * scaleX);
          newArea.height = Math.max(50, prev.height + translationY * scaleY);
          break;
        case 'bottomRight':
          newArea.width = Math.max(50, prev.width + translationX * scaleX);
          newArea.height = Math.max(50, prev.height + translationY * scaleY);
          break;
      }

      // Ensure crop area stays within image bounds
      newArea.width = Math.min(newArea.width, imageSize.width - newArea.x);
      newArea.height = Math.min(newArea.height, imageSize.height - newArea.y);

      return newArea;
    });
  };

  const saveCroppedImage = async (imageUri: string) => {
    try {
      if (mediaLibraryPermission) {
        console.log("Saving photo to library...");
        await MediaLibrary.saveToLibraryAsync(imageUri);
        console.log("Photo saved to library");

        const album = await getOrCreateReceiptAlbum();
        console.log("Using album:", album.title, "ID:", album.id);

        const recentAssets = await MediaLibrary.getAssetsAsync({
          first: 1,
          mediaType: "photo",
          sortBy: ["creationTime"],
        });

        if (recentAssets.assets.length > 0) {
          const latestAsset = recentAssets.assets[0];
          console.log("Found latest asset:", latestAsset.id);

          await MediaLibrary.addAssetsToAlbumAsync([latestAsset], album, false);
          console.log("Photo added to album successfully");

          // Close crop modal
          setCropModalVisible(false);
          setCapturedImageUri("");
          setIsCropping(false);

          // Store the photo ID and show title modal
          setCurrentPhotoId(latestAsset.id);
          setPhotoTitle("");
          setTitleModalVisible(true);

          triggerRefresh();
        } else {
          console.log("No recent assets found");
          Alert.alert("Error", "Photo saved but could not be added to album.");
          setIsCropping(false);
        }
      } else {
        Alert.alert(
          "Permission Required",
          "Please grant permission to save photos to your library."
        );
        setIsCropping(false);
      }
    } catch (error) {
      console.error("Error saving image:", error);
      Alert.alert("Error", "Failed to save image.");
      setIsCropping(false);
    }
  };

  const getOrCreateReceiptAlbum = async () => {
    try {
      const albums = await MediaLibrary.getAlbumsAsync();
      console.log("Available albums:", albums.map((a) => a.title));

      const existingAlbum = albums.find((album) => album.title === RECEIPT_ALBUM_NAME);

      if (existingAlbum) {
        console.log("Found existing album:", existingAlbum.title);
        return existingAlbum;
      }

      console.log("Creating new album:", RECEIPT_ALBUM_NAME);
      const newAlbum = await MediaLibrary.createAlbumAsync(RECEIPT_ALBUM_NAME);
      console.log("Created album:", newAlbum.title);
      return newAlbum;
    } catch (error) {
      console.error("Error creating/getting album:", error);
      throw error;
    }
  };

  const handleSaveTitle = async () => {
    if (!currentPhotoId) return;

    // Store the metadata in Zustand
    setPhotoMetadata(currentPhotoId, {
      title: photoTitle.trim() || "Untitled Receipt",
      location: currentLocation,
    });

    setTitleModalVisible(false);
    setPhotoTitle("");
    Alert.alert("Success", "Receipt saved with title and location!");
  };

  const handleCancelReceipt = async () => {
    Alert.alert(
      "Cancel Receipt",
      "Are you sure you want to discard this receipt? The photo will be deleted.",
      [
        {
          text: "Keep Receipt",
          style: "cancel",
        },
        {
          text: "Discard",
          style: "destructive",
          onPress: async () => {
            try {
              if (currentPhotoId) {
                // Delete the photo from media library
                await MediaLibrary.deleteAssetsAsync([currentPhotoId]);
                console.log("Photo deleted:", currentPhotoId);
                
                // Refresh gallery
                triggerRefresh();
              }
              
                    // Close modal and reset state
                    setTitleModalVisible(false);
                    setPhotoTitle("");
                    setCurrentPhotoId("");
                    
                    // Show toast instead of alert
                    Toast.show({
                      type: 'success',
                      text1: 'Receipt Discarded',
                      text2: 'Photo has been deleted',
                      visibilityTime: 2000,
                    });
            } catch (error) {
              console.error("Error deleting photo:", error);
              Alert.alert("Error", "Failed to delete photo. Please try again.");
            }
          },
        },
      ]
    );
  };

  if (!permission) {
    return (
      <View style={styles.container}>
        <Text style={styles.message}>Requesting camera permission...</Text>
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={styles.container}>
        <Text style={styles.message}>We need your permission to show the camera</Text>
        <TouchableOpacity style={styles.button} onPress={requestPermission}>
          <Text style={styles.buttonText}>Grant Permission</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <CameraView
        ref={cameraRef}
        style={styles.camera}
        facing={facing}
        mode="picture"
        pictureSize={pictureSize}
        zoom={zoom}
        flash={flashMode}
      />
      <View style={styles.cameraOverlay}>
        {/* Zoom controls */}
        <View style={styles.zoomControls}>
          <TouchableOpacity 
            style={[styles.zoomButton, zoom >= 1 && styles.zoomButtonDisabled]} 
            onPress={handleZoomIn}
            disabled={zoom >= 1}
          >
            <Ionicons name="add" size={24} color="#FFFFFF" />
          </TouchableOpacity>
          
          {zoom > 0 && (
            <View style={styles.zoomIndicator}>
              <Text style={styles.zoomText}>{(zoom * 10).toFixed(1)}x</Text>
            </View>
          )}
          
          <TouchableOpacity 
            style={[styles.zoomButton, zoom <= 0 && styles.zoomButtonDisabled]} 
            onPress={handleZoomOut}
            disabled={zoom <= 0}
          >
            <Ionicons name="remove" size={24} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
        
        <View style={styles.bottomControls}>
          <TouchableOpacity style={styles.captureButton} onPress={takePicture}>
            <View style={styles.captureButtonInner} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Crop Modal */}
      <Modal visible={cropModalVisible} transparent={false} animationType="slide">
        <GestureHandlerRootView style={{ flex: 1, backgroundColor: "#000000" }}>
          {/* Preview Image */}
          {capturedImageUri && (
            <View style={{ flex: 1 }}>
              <Image
                source={{ uri: capturedImageUri }}
                style={{ flex: 1, width: "100%", height: "100%" }}
                contentFit="contain"
              />
              
              {/* Crop Overlay */}
              {imageSize.width > 0 && (() => {
                // Calculate the actual display area of the image
                const imageAspectRatio = imageSize.width / imageSize.height;
                const screenAspectRatio = width / height;
                
                let displayWidth, displayHeight, offsetX = 0, offsetY = 0;
                
                if (imageAspectRatio > screenAspectRatio) {
                  // Image is wider than screen
                  displayWidth = width;
                  displayHeight = width / imageAspectRatio;
                  offsetY = (height - displayHeight) / 2;
                } else {
                  // Image is taller than screen
                  displayHeight = height;
                  displayWidth = height * imageAspectRatio;
                  offsetX = (width - displayWidth) / 2;
                }
                
                // Convert crop area from image coordinates to display coordinates
                const cropDisplayX = offsetX + (cropArea.x / imageSize.width) * displayWidth;
                const cropDisplayY = offsetY + (cropArea.y / imageSize.height) * displayHeight;
                const cropDisplayWidth = (cropArea.width / imageSize.width) * displayWidth;
                const cropDisplayHeight = (cropArea.height / imageSize.height) * displayHeight;
                
                return (
                  <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
                    {/* Semi-transparent overlay outside crop area */}
                    <View style={[styles.cropOverlay, { 
                      left: 0, 
                      top: 0, 
                      right: 0, 
                      height: cropDisplayY 
                    }]} />
                    <View style={[styles.cropOverlay, { 
                      left: 0, 
                      top: cropDisplayY, 
                      width: cropDisplayX, 
                      height: cropDisplayHeight 
                    }]} />
                    <View style={[styles.cropOverlay, { 
                      right: 0, 
                      top: cropDisplayY, 
                      width: width - (cropDisplayX + cropDisplayWidth), 
                      height: cropDisplayHeight 
                    }]} />
                    <View style={[styles.cropOverlay, { 
                      left: 0, 
                      bottom: 0, 
                      right: 0, 
                      height: height - (cropDisplayY + cropDisplayHeight) 
                    }]} />
                    
                    {/* Crop Rectangle */}
                    <View style={[styles.cropRect, {
                      left: cropDisplayX,
                      top: cropDisplayY,
                      width: cropDisplayWidth,
                      height: cropDisplayHeight,
                    }]}>
                      {/* Corner Handles */}
                      <PanGestureHandler onGestureEvent={handleCornerDrag('topLeft')}>
                        <View style={[styles.corner, styles.topLeft]} />
                      </PanGestureHandler>
                      <PanGestureHandler onGestureEvent={handleCornerDrag('topRight')}>
                        <View style={[styles.corner, styles.topRight]} />
                      </PanGestureHandler>
                      <PanGestureHandler onGestureEvent={handleCornerDrag('bottomLeft')}>
                        <View style={[styles.corner, styles.bottomLeft]} />
                      </PanGestureHandler>
                      <PanGestureHandler onGestureEvent={handleCornerDrag('bottomRight')}>
                        <View style={[styles.corner, styles.bottomRight]} />
                      </PanGestureHandler>
                    </View>
                  </View>
                );
              })()}
            </View>
          )}

          {/* Controls - Overlay at bottom */}
          <View style={styles.cropControlsOverlay}>
            <TouchableOpacity
              style={styles.cropButton}
              onPress={handleCropImage}
              disabled={isCropping}
            >
              {isCropping ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <>
                  <Ionicons name="crop-outline" size={24} color="#FFFFFF" />
                  <Text style={styles.cropButtonText}>Crop & Save</Text>
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.cropButton, styles.skipButton]}
              onPress={handleSkipCrop}
              disabled={isCropping}
            >
              <Ionicons name="checkmark-outline" size={24} color="#FFFFFF" />
              <Text style={styles.cropButtonText}>Use As Is</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.cropButton, styles.cancelButton]}
              onPress={() => {
                setCropModalVisible(false);
                setCapturedImageUri("");
              }}
              disabled={isCropping}
            >
              <Ionicons name="close-outline" size={24} color="#FFFFFF" />
              <Text style={styles.cropButtonText}>Retake</Text>
            </TouchableOpacity>
          </View>
        </GestureHandlerRootView>
      </Modal>

      {/* Title and Location Modal */}
      <Modal visible={titleModalVisible} transparent animationType="slide" onRequestClose={() => setTitleModalVisible(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.modalContainer}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add Receipt Details</Text>
              <TouchableOpacity onPress={() => setTitleModalVisible(false)}>
                <Ionicons name="close" size={28} color="#000000" />
              </TouchableOpacity>
            </View>

            {/* Title Input */}
            <View style={styles.inputSection}>
              <Text style={styles.label}>Receipt Title (optional)</Text>
              <TextInput
                style={styles.titleInput}
                placeholder="e.g., Dinner at Restaurant XYZ"
                value={photoTitle}
                onChangeText={setPhotoTitle}
                placeholderTextColor="#999999"
              />
            </View>

            {/* Location Display */}
            <View style={styles.inputSection}>
              <View style={styles.locationHeader}>
                <Text style={styles.label}>Location</Text>
                <TouchableOpacity onPress={getCurrentLocation}>
                  <Ionicons name="refresh" size={20} color="#007AFF" />
                </TouchableOpacity>
              </View>
              <View style={styles.locationDisplay}>
                {isLoadingLocation ? (
                  <ActivityIndicator size="small" color="#007AFF" />
                ) : (
                  <Text style={styles.locationText}>{currentLocation}</Text>
                )}
              </View>
            </View>

            {/* Action Buttons */}
            <View style={styles.buttonRow}>
              <TouchableOpacity 
                style={[styles.actionButton, styles.cancelButtonStyle]} 
                onPress={handleCancelReceipt}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              
              <TouchableOpacity 
                style={[styles.actionButton, styles.saveButton]} 
                onPress={handleSaveTitle}
              >
                <Text style={styles.saveButtonText}>Save Receipt</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const createStyles = (colors: { background: string; text: string; textSecondary: string; border: string; cardBackground: string }) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#000000",
  },
  camera: {
    flex: 1,
  },
  cameraOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "transparent",
    justifyContent: "flex-end",
    alignItems: "center",
  },
  zoomControls: {
    position: "absolute",
    right: 20,
    top: "50%",
    marginTop: -80,
    alignItems: "center",
    gap: 12,
  },
  zoomButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(0, 0, 0, 0.6)",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: "rgba(255, 255, 255, 0.3)",
  },
  zoomButtonDisabled: {
    opacity: 0.3,
  },
  zoomIndicator: {
    backgroundColor: "rgba(0, 0, 0, 0.6)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  zoomText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "600",
  },
  bottomControls: {
    alignItems: "center",
    paddingBottom: 50,
  },
  captureButton: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "rgba(255, 255, 255, 0.3)",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 4,
    borderColor: "#FFFFFF",
  },
  captureButtonInner: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "#FFFFFF",
  },
  cropControls: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    padding: 20,
    paddingBottom: 40,
    backgroundColor: "rgba(0, 0, 0, 0.8)",
  },
  cropControlsOverlay: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "center",
    paddingVertical: 20,
    paddingHorizontal: 20,
    backgroundColor: "rgba(0, 0, 0, 0.8)",
    paddingBottom: Platform.OS === "ios" ? 40 : 20, // Account for home indicator
  },
  cropButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#007AFF",
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 10,
    marginBottom: 12,
    gap: 8,
  },
  skipButton: {
    backgroundColor: "#4CAF50",
  },
  cancelButton: {
    backgroundColor: "#666666",
  },
  cropButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "600",
  },
  cropOverlay: {
    position: "absolute",
    backgroundColor: "rgba(0, 0, 0, 0.5)",
  },
  cropRect: {
    position: "absolute",
    borderWidth: 2,
    borderColor: "#00FF00",
    borderStyle: "dashed",
  },
  corner: {
    position: "absolute",
    width: 30,
    height: 30,
    backgroundColor: "#00FF00",
    borderWidth: 2,
    borderColor: "#FFFFFF",
    borderRadius: 15,
  },
  topLeft: {
    top: -15,
    left: -15,
  },
  topRight: {
    top: -15,
    right: -15,
  },
  bottomLeft: {
    bottom: -15,
    left: -15,
  },
  bottomRight: {
    bottom: -15,
    right: -15,
  },
  message: {
    fontSize: 16,
    textAlign: "center",
    color: "#FFFFFF",
    marginHorizontal: 20,
  },
  button: {
    backgroundColor: "#007AFF",
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
    marginTop: 20,
    alignSelf: "center",
  },
  buttonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "600",
  },
  modalContainer: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(0, 0, 0, 0.5)",
  },
  modalContent: {
    backgroundColor: colors.background,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 30,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: colors.text,
  },
  inputSection: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.text,
    marginBottom: 8,
  },
  titleInput: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    color: colors.text,
    backgroundColor: colors.background,
  },
  locationHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  locationDisplay: {
    backgroundColor: colors.cardBackground,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    justifyContent: "center",
    minHeight: 44,
  },
  locationText: {
    fontSize: 14,
    color: colors.text,
  },
  buttonRow: {
    flexDirection: "row",
    gap: 12,
    marginTop: 10,
  },
  actionButton: {
    flex: 1,
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: "center",
  },
  saveButton: {
    backgroundColor: "#007AFF",
  },
  saveButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "600",
  },
  cancelButtonStyle: {
    backgroundColor: colors.cardBackground,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cancelButtonText: {
    color: "#FF3B30",
    fontSize: 16,
    fontWeight: "600",
  },
});
