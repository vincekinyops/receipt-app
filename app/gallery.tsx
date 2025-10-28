import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Platform,
  Modal,
  SectionList,
  TextInput,
  FlatList,
  KeyboardAvoidingView,
  Switch,
  Share,
} from "react-native";
import { Image } from "expo-image";
import * as MediaLibrary from "expo-media-library";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { useAppStore } from "@/lib/store";
import { Ionicons } from "@expo/vector-icons";
import {
  GestureHandlerRootView,
  Gesture,
  GestureDetector,
} from "react-native-gesture-handler";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import Toast from "react-native-toast-message";

const RECEIPT_ALBUM_NAME = "Receipt App";

interface PhotoItem {
  id: string;
  uri: string;
  createdAt: number;
}

interface PhotoSection {
  title: string;
  data: PhotoItem[];
}

interface GridPhotoSection {
  title: string;
  data: PhotoItem[][];
}

export default function Gallery() {
  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [permission, setPermission] = useState<boolean | null>(null);
  const [selectedPhoto, setSelectedPhoto] = useState<PhotoItem | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [showSearch, setShowSearch] = useState(false);
  const [isGridView, setIsGridView] = useState(true);
  const [showMenu, setShowMenu] = useState(false);
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editLocation, setEditLocation] = useState("");
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [selectedPhotos, setSelectedPhotos] = useState<Set<string>>(new Set());
  const refreshTrigger = useAppStore((state) => state.refreshTrigger);
  const groupBy = useAppStore((state) => state.groupBy);
  const sortOrder = useAppStore((state) => state.sortOrder);
  const setGroupBy = useAppStore((state) => state.setGroupBy);
  const setSortOrder = useAppStore((state) => state.setSortOrder);
  const getPhotoMetadata = useAppStore((state) => state.getPhotoMetadata);
  const setPhotoMetadata = useAppStore((state) => state.setPhotoMetadata);
  const theme = useAppStore((state) => state.theme);
  const navigation = useNavigation();

  const isDark = theme === "dark";
  
  const colors = {
    background: isDark ? "#000000" : "#FFFFFF",
    text: isDark ? "#FFFFFF" : "#000000",
    textSecondary: isDark ? "#A0A0A0" : "#666666",
    border: isDark ? "#38383A" : "#E5E5EA",
    cardBackground: isDark ? "#1C1C1E" : "#F5F5F5",
  };

  const styles = createStyles(colors);
  const scale = useSharedValue(1);

  // Set up navigation header with menu and search buttons
  useEffect(() => {
    const iconColor = isDark ? "#FFFFFF" : "#000000";
    
    if (isSelectionMode) {
      // Selection mode navbar
      navigation.setOptions({
        headerLeft: () => (
          <TouchableOpacity
            style={{ marginLeft: 16 }}
            onPress={handleCancelSelection}
          >
            <Text style={{ color: iconColor, fontSize: 16 }}>Cancel</Text>
          </TouchableOpacity>
        ),
        headerRight: () => (
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <TouchableOpacity
              style={{ marginRight: 16 }}
              onPress={handleShare}
              disabled={selectedPhotos.size === 0}
            >
              <Ionicons 
                name="share-outline" 
                size={24} 
                color={selectedPhotos.size === 0 ? colors.textSecondary : iconColor} 
              />
            </TouchableOpacity>
            <TouchableOpacity
              style={{ marginRight: 16 }}
              onPress={handleDelete}
              disabled={selectedPhotos.size === 0}
            >
              <Ionicons 
                name="trash-outline" 
                size={24} 
                color={selectedPhotos.size === 0 ? colors.textSecondary : "#FF3B30"} 
              />
            </TouchableOpacity>
          </View>
        ),
      });
    } else {
      // Normal mode navbar
      navigation.setOptions({
        headerLeft: () => (
          <TouchableOpacity
            style={{ marginLeft: 16 }}
            onPress={() => setShowMenu(!showMenu)}
          >
            <Ionicons
              name="ellipsis-horizontal"
              size={24}
              color={iconColor}
            />
          </TouchableOpacity>
        ),
        headerRight: () => (
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <TouchableOpacity
              style={{ marginRight: 16 }}
              onPress={() => setShowSearch(!showSearch)}
            >
              <Ionicons name="search-outline" size={24} color={iconColor} />
            </TouchableOpacity>
            <TouchableOpacity
              style={{ marginRight: 16 }}
              onPress={() => setIsSelectionMode(true)}
            >
              <Ionicons name="checkmark-circle-outline" size={24} color={iconColor} />
            </TouchableOpacity>
          </View>
        ),
      });
    }
  }, [navigation, showMenu, showSearch, isDark, isSelectionMode, selectedPhotos.size]);

  useEffect(() => {
    requestPermission();
  }, []);

  // Auto-refresh when gallery tab is focused
  useFocusEffect(
    React.useCallback(() => {
      if (permission === true) {
        loadPhotos();
      }
    }, [permission])
  );

  // Refresh when a new photo is saved
  useEffect(() => {
    if (permission === true && refreshTrigger > 0) {
      loadPhotos();
    }
  }, [refreshTrigger, permission]);

  // Debug edit modal visibility
  useEffect(() => {
    console.log("editModalVisible changed to:", editModalVisible);
  }, [editModalVisible]);

  const requestPermission = async () => {
    const { status } = await MediaLibrary.requestPermissionsAsync();
    setPermission(status === "granted");

    if (status === "granted") {
      loadPhotos();
    } else {
      Alert.alert(
        "Permission Required",
        "Please grant permission to access your photo library to view photos."
      );
    }
  };

  const loadPhotos = async () => {
    try {
      console.log("Loading photos from gallery...");
      const albums = await MediaLibrary.getAlbumsAsync();
      // console.log("Available albums:", albums.map((a) => a.title));

      const receiptAlbum = albums.find((album) => album.title === RECEIPT_ALBUM_NAME);

      if (receiptAlbum) {
        // console.log("Found receipt album:", receiptAlbum.title, "ID:", receiptAlbum.id);
        const assets = await MediaLibrary.getAssetsAsync({
          album: receiptAlbum,
          first: 50,
          mediaType: "photo",
          sortBy: ["creationTime"],
        });

        // console.log("Found", assets.assets.length, "photos in album");

        const photoData: PhotoItem[] = assets.assets.map((asset) => ({
          id: asset.id,
          uri: asset.uri,
          createdAt: asset.creationTime || 0,
        }));

        // console.log("Photo data:", photoData);
        setPhotos(photoData);
      } else {
        console.log("Receipt album not found");
        setPhotos([]);
      }
    } catch (error) {
      console.error("Error loading photos:", error);
      Alert.alert("Error", "Failed to load photos from gallery.");
    }
  };

  const getGroupKey = (timestamp: number): string => {
    const date = new Date(timestamp);
    if (groupBy === "monthly") {
      return date.toLocaleDateString("en-US", { year: "numeric", month: "long" });
    } else {
      const weekStart = new Date(date);
      weekStart.setDate(date.getDate() - date.getDay());
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekStart.getDate() + 6);
      return `Week of ${weekStart.toLocaleDateString("en-US", { month: "short", day: "numeric" })} - ${weekEnd.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`;
    }
  };

  const handlePhotoPress = (photo: PhotoItem) => {
    if (isSelectionMode) {
      togglePhotoSelection(photo.id);
    } else {
      openFullScreen(photo);
    }
  };

  const togglePhotoSelection = (photoId: string) => {
    setSelectedPhotos((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(photoId)) {
        newSet.delete(photoId);
      } else {
        newSet.add(photoId);
      }
      return newSet;
    });
  };

  const handleCancelSelection = () => {
    setIsSelectionMode(false);
    setSelectedPhotos(new Set());
  };

  const handleShare = async () => {
    if (selectedPhotos.size === 0) return;
    
    try {
      // Get the URIs of selected photos
      const selectedPhotosList = photos.filter(photo => selectedPhotos.has(photo.id));
      
      if (selectedPhotosList.length === 0) {
        Alert.alert("Error", "No photos to share");
        return;
      }

      // For single photo, share the URI directly
      if (selectedPhotosList.length === 1) {
        const result = await Share.share({
          message: "Check out this receipt!",
          url: selectedPhotosList[0].uri,
        });

        if (result.action === Share.sharedAction) {
          console.log("Shared successfully");
          handleCancelSelection();
        }
      } else {
        // For multiple photos, share a message with count
        // Note: Native Share API has limitations with multiple files
        // For proper multi-file sharing, you'd need expo-sharing
        const result = await Share.share({
          message: `Sharing ${selectedPhotosList.length} receipt photos`,
        });

        if (result.action === Share.sharedAction) {
          console.log("Shared successfully");
          Alert.alert(
            "Note", 
            "For sharing multiple photos, please select them one at a time, or use your device's native photo app for batch sharing.",
            [{ text: "OK", onPress: () => handleCancelSelection() }]
          );
        }
      }
    } catch (error) {
      console.error("Error sharing photos:", error);
      Alert.alert("Error", "Failed to share photos");
    }
  };

  const handleDelete = async () => {
    if (selectedPhotos.size === 0) return;

    Alert.alert(
      "Delete Photos",
      `Are you sure you want to delete ${selectedPhotos.size} photo(s)? This cannot be undone.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              // Delete photos from media library
              await MediaLibrary.deleteAssetsAsync(Array.from(selectedPhotos));
              
              // Show toast instead of alert
              Toast.show({
                type: 'success',
                text1: 'Photos Deleted',
                text2: `${selectedPhotos.size} photo(s) deleted`,
                visibilityTime: 2000,
              });
              
              handleCancelSelection();
              loadPhotos(); // Refresh gallery
            } catch (error) {
              console.error("Error deleting photos:", error);
              Alert.alert("Error", "Failed to delete photos");
            }
          },
        },
      ]
    );
  };

  const groupAndSortPhotos = (): PhotoSection[] => {
    if (photos.length === 0) return [];

    // Filter photos based on search query
    let filteredPhotos = photos;
    if (searchQuery.trim()) {
      filteredPhotos = photos.filter((photo) => {
        const metadata = getPhotoMetadata(photo.id);
        if (!metadata) return false;
        
        const title = metadata.title?.toLowerCase() || "";
        const location = metadata.location?.toLowerCase() || "";
        const query = searchQuery.toLowerCase();
        
        return title.includes(query) || location.includes(query);
      });
    }

    // Sort photos by date
    const sortedPhotos = [...filteredPhotos].sort((a, b) => {
      const diff = a.createdAt - b.createdAt;
      return sortOrder === "asc" ? diff : -diff;
    });

    // Group photos
    const grouped = new Map<string, PhotoItem[]>();
    sortedPhotos.forEach((photo) => {
      const key = getGroupKey(photo.createdAt);
      if (!grouped.has(key)) {
        grouped.set(key, []);
      }
      grouped.get(key)?.push(photo);
    });

    // Convert to array and maintain order
    const result: PhotoSection[] = [];
    const sorted = Array.from(grouped.entries()).sort((a, b) => {
      const dateA = new Date(a[0]);
      const dateB = new Date(b[0]);
      return sortOrder === "asc" ? dateA.getTime() - dateB.getTime() : dateB.getTime() - dateA.getTime();
    });

    sorted.forEach(([title, data]) => {
      result.push({ title, data });
    });

    return result;
  };

  const openFullScreen = (photo: PhotoItem) => {
    setSelectedPhoto(photo);
    setModalVisible(true);
    scale.value = 1;
  };

  const closeFullScreen = () => {
    scale.value = withSpring(1);
    setModalVisible(false);
    setSelectedPhoto(null);
  };

  const openEditModal = () => {
    console.log("Edit button clicked, selectedPhoto:", selectedPhoto?.id);
    if (selectedPhoto) {
      const metadata = getPhotoMetadata(selectedPhoto.id);
      console.log("Metadata:", metadata);
      setEditTitle(metadata?.title || "");
      setEditLocation(metadata?.location || "");
      setEditModalVisible(true);
      console.log("Edit modal should be visible now");
    } else {
      console.log("No selected photo!");
    }
  };

  const closeEditModal = () => {
    console.log("Closing edit modal");
    setEditModalVisible(false);
    setEditTitle("");
    setEditLocation("");
  };

  const handleSaveEdit = () => {
    if (selectedPhoto) {
      setPhotoMetadata(selectedPhoto.id, {
        title: editTitle.trim() || "Untitled Receipt",
        location: editLocation.trim() || "Unknown Location",
      });
      closeEditModal();
      Alert.alert("Success", "Receipt details updated!");
    }
  };

  const pinchGesture = Gesture.Pinch()
    .onUpdate((e) => {
      scale.value = e.scale;
    })
    .onEnd(() => {
      if (scale.value > 3) {
        scale.value = withSpring(3);
      } else if (scale.value < 1) {
        scale.value = withSpring(1);
      }
    });

  const animatedStyle = useAnimatedStyle(() => {
    return {
      transform: [{ scale: scale.value }],
    };
  });

  const renderGridPhoto = (photo: PhotoItem) => {
    const metadata = getPhotoMetadata(photo.id);
    const isSelected = selectedPhotos.has(photo.id);
    return (
      <TouchableOpacity
        key={photo.id}
        style={[styles.photoContainerGrid, isSelected && styles.photoSelected]}
        onPress={() => handlePhotoPress(photo)}
        activeOpacity={0.7}
      >
        <Image
          style={styles.photoGrid}
          contentFit="cover"
          source={photo.uri}
          priority="high"
          cachePolicy="memory-disk"
        />
        {isSelectionMode && (
          <View style={styles.selectionOverlay}>
            <View style={[styles.selectionCheckbox, isSelected && styles.selectionCheckboxSelected]}>
              {isSelected && <Ionicons name="checkmark" size={16} color="#FFFFFF" />}
            </View>
          </View>
        )}
        {metadata && !isSelectionMode && (
          <View style={styles.photoMetadataGrid}>
            <Text style={styles.photoTitleGrid} numberOfLines={1}>
              {metadata.title}
            </Text>
            <Text style={styles.photoLocationGrid} numberOfLines={1}>
              {metadata.location}
            </Text>
          </View>
        )}
      </TouchableOpacity>
    );
  };

  const renderGridSection = ({ item }: { item: PhotoItem[] }) => {
    return (
      <View style={styles.gridRow}>
        {item.map((photo) => renderGridPhoto(photo))}
      </View>
    );
  };

  const renderListPhoto = ({ item }: { item: PhotoItem }) => {
    const metadata = getPhotoMetadata(item.id);
    const isSelected = selectedPhotos.has(item.id);
    return (
      <TouchableOpacity
        style={[styles.photoContainerList, isSelected && styles.photoSelected]}
        onPress={() => handlePhotoPress(item)}
        activeOpacity={0.7}
      >
        <Image
          style={styles.photoList}
          contentFit="cover"
          source={item.uri}
          priority="high"
          cachePolicy="memory-disk"
        />
        {isSelectionMode && (
          <View style={styles.selectionOverlayList}>
            <View style={[styles.selectionCheckbox, isSelected && styles.selectionCheckboxSelected]}>
              {isSelected && <Ionicons name="checkmark" size={16} color="#FFFFFF" />}
            </View>
          </View>
        )}
        {metadata && !isSelectionMode && (
          <View style={styles.photoMetadataList}>
            <Text style={styles.photoTitleList} numberOfLines={1}>
              {metadata.title}
            </Text>
            <Text style={styles.photoLocationList} numberOfLines={1}>
              {metadata.location}
            </Text>
          </View>
        )}
      </TouchableOpacity>
    );
  };


  const renderSectionHeader = ({ section: { title } }: { section: PhotoSection | GridPhotoSection }) => (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>{title}</Text>
    </View>
  );

  if (permission === null) {
    return (
      <View style={styles.container}>
        <Text style={styles.message}>Requesting permission...</Text>
      </View>
    );
  }

  if (permission === false) {
    return (
      <View style={styles.container}>
        <Text style={styles.message}>
          Permission denied. Please enable photo library access in settings.
        </Text>
        <TouchableOpacity style={styles.button} onPress={requestPermission}>
          <Text style={styles.buttonText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (Platform.OS === "web") {
    return (
      <View style={styles.container}>
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>Gallery not supported on web</Text>
          <Text style={styles.emptySubtext}>
            Use a device or simulator to view the Receipt App album
          </Text>
        </View>
      </View>
    );
  }

  const sections = groupAndSortPhotos();

  // Transform sections for grid view - group photos into rows of 3
  const gridSections: GridPhotoSection[] = sections.map((section) => {
    const rows: PhotoItem[][] = [];
    for (let i = 0; i < section.data.length; i += 3) {
      rows.push(section.data.slice(i, i + 3));
    }
    return { ...section, data: rows };
  });

  return (
    <View style={styles.container}>
      {showSearch && (
        <View style={styles.searchContainer}>
          <View style={styles.searchInputContainer}>
            <Ionicons name="search-outline" size={20} color={colors.textSecondary} style={styles.searchIcon} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search by title or location..."
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholderTextColor="#999999"
              autoFocus={true}
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity
                onPress={() => setSearchQuery("")}
                style={styles.clearButton}
              >
                <Ionicons name="close-circle" size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            )}
          </View>
        </View>
      )}

      {showMenu && (
        <View style={styles.menuPanel}>
          {/* View Mode */}
          <TouchableOpacity 
            style={styles.menuItem}
            onPress={() => {
              setIsGridView(!isGridView);
              setShowMenu(false);
            }}
          >
            <Ionicons 
              name={isGridView ? "list-outline" : "grid-outline"} 
              size={20} 
              color={colors.text} 
            />
            <Text style={styles.menuItemText}>
              Switch to {isGridView ? "List" : "Grid"} View
            </Text>
          </TouchableOpacity>

          <View style={styles.menuDivider} />

          {/* Filters Section */}
          <Text style={styles.menuSectionTitle}>Filters</Text>
          
          {/* Group By Toggle */}
          <View style={styles.toggleRow}>
            <View style={styles.toggleLabels}>
              <Text style={[styles.toggleLabel, groupBy === "weekly" && styles.toggleLabelActive]}>
                Weekly
              </Text>
              <Text style={[styles.toggleLabel, groupBy === "monthly" && styles.toggleLabelActive]}>
                Monthly
              </Text>
            </View>
            <Switch
              value={groupBy === "monthly"}
              onValueChange={(value) => setGroupBy(value ? "monthly" : "weekly")}
              trackColor={{ false: "#767577", true: "#81c784" }}
              thumbColor={groupBy === "monthly" ? "#4CAF50" : "#f4f3f4"}
              ios_backgroundColor="#3e3e3e"
            />
          </View>

          {/* Sort By Toggle */}
          <View style={styles.toggleRow}>
            <View style={styles.toggleLabels}>
              <Text style={[styles.toggleLabel, sortOrder === "asc" && styles.toggleLabelActive]}>
                Oldest
              </Text>
              <Text style={[styles.toggleLabel, sortOrder === "desc" && styles.toggleLabelActive]}>
                Newest
              </Text>
            </View>
            <Switch
              value={sortOrder === "desc"}
              onValueChange={(value) => setSortOrder(value ? "desc" : "asc")}
              trackColor={{ false: "#767577", true: "#81c784" }}
              thumbColor={sortOrder === "desc" ? "#4CAF50" : "#f4f3f4"}
              ios_backgroundColor="#3e3e3e"
            />
          </View>
        </View>
      )}

      {sections.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>
            {searchQuery.trim() 
              ? `No photos found matching "${searchQuery}"`
              : "No receipt photos found"
            }
          </Text>
          <Text style={styles.emptySubtext}>
            {searchQuery.trim() 
              ? "Try searching with different keywords"
              : "Take photos using the Photo tab to see them here"
            }
          </Text>
          <TouchableOpacity style={styles.button} onPress={loadPhotos}>
            <Text style={styles.buttonText}>Refresh</Text>
          </TouchableOpacity>
        </View>
      ) : isGridView ? (
          <SectionList<PhotoItem[], GridPhotoSection>
            key="grid-view"
            sections={gridSections}
            keyExtractor={(item, index) => `row-${index}`}
            renderItem={renderGridSection}
            renderSectionHeader={renderSectionHeader}
            contentContainerStyle={styles.photoGridContainer}
            style={{ flex: 1, width: "100%" }}
            scrollEnabled={true}
          />
      ) : (
          <SectionList
            key="list-view"
            sections={sections}
            keyExtractor={(item) => item.id}
            renderItem={renderListPhoto}
            renderSectionHeader={renderSectionHeader}
            contentContainerStyle={styles.photoListContainer}
            style={{ flex: 1, width: "100%" }}
            scrollEnabled={true}
          />
      )}

      {/* Full-screen modal */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
        onRequestClose={closeFullScreen}
      >
        <GestureHandlerRootView style={{ flex: 1 }}>
          <View style={styles.fullScreenContainer}>
            <View style={styles.fullScreenHeader}>
              <TouchableOpacity
                style={styles.editButton}
                onPress={() => {
                  console.log("Edit button touched!");
                  openEditModal();
                }}
                activeOpacity={0.7}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="create-outline" size={28} color="#FFFFFF" />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.closeButton}
                onPress={closeFullScreen}
                activeOpacity={0.7}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="close" size={28} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            {selectedPhoto && !editModalVisible && (
              <GestureDetector gesture={pinchGesture}>
                <Animated.View
                  style={[styles.fullScreenImageContainer, animatedStyle]}
                >
                  <Image
                    style={styles.fullScreenImage}
                    contentFit="contain"
                    source={selectedPhoto.uri}
                    priority="high"
                    cachePolicy="memory-disk"
                  />
                </Animated.View>
              </GestureDetector>
            )}

            {/* Edit modal INSIDE full-screen modal */}
            {editModalVisible && (
              <View
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  right: 0,
                  bottom: 0,
                  backgroundColor: "rgba(0, 0, 0, 0.7)",
                  justifyContent: "flex-end",
                }}
              >
                <TouchableOpacity
                  style={{ flex: 1 }}
                  activeOpacity={1}
                  onPress={closeEditModal}
                />
                <KeyboardAvoidingView
                  behavior={Platform.OS === "ios" ? "padding" : "height"}
                >
                  <View
                    style={{
                      backgroundColor: isDark ? "#1C1C1E" : "#FFFFFF",
                      borderTopLeftRadius: 20,
                      borderTopRightRadius: 20,
                      paddingHorizontal: 20,
                      paddingTop: 20,
                      paddingBottom: 30,
                      minHeight: 300,
                      shadowColor: "#000",
                      shadowOffset: { width: 0, height: -2 },
                      shadowOpacity: 0.25,
                      shadowRadius: 8,
                      elevation: 5,
                    }}
                  >
                    <View style={styles.editModalHeader}>
                      <Text style={styles.editModalTitle}>Edit Receipt Details</Text>
                      <TouchableOpacity onPress={closeEditModal}>
                        <Ionicons name="close" size={28} color={colors.text} />
                      </TouchableOpacity>
                    </View>

                    <View style={styles.editInputSection}>
                      <Text style={styles.editLabel}>Title</Text>
                      <TextInput
                        style={styles.editInput}
                        placeholder="e.g., Dinner at Restaurant XYZ"
                        value={editTitle}
                        onChangeText={setEditTitle}
                        placeholderTextColor={colors.textSecondary}
                        autoFocus={true}
                      />
                    </View>

                    <View style={styles.editInputSection}>
                      <Text style={styles.editLabel}>Location</Text>
                      <TextInput
                        style={styles.editInput}
                        placeholder="e.g., New York, NY"
                        value={editLocation}
                        onChangeText={setEditLocation}
                        placeholderTextColor={colors.textSecondary}
                      />
                    </View>

                    <TouchableOpacity style={styles.editSaveButton} onPress={handleSaveEdit}>
                      <Text style={styles.editSaveButtonText}>Save Changes</Text>
                    </TouchableOpacity>
                  </View>
                </KeyboardAvoidingView>
              </View>
            )}
          </View>
        </GestureHandlerRootView>
      </Modal>

    </View>
  );
}

const createStyles = (colors: { background: string; text: string; textSecondary: string; border: string; cardBackground: string }) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  searchContainer: {
    backgroundColor: colors.cardBackground,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  searchInputContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.background,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: colors.text,
  },
  clearButton: {
    marginLeft: 8,
  },
  menuPanel: {
    backgroundColor: colors.cardBackground,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 8,
    gap: 12,
  },
  menuItemText: {
    fontSize: 16,
    color: colors.text,
    fontWeight: "500",
  },
  menuDivider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: 8,
  },
  menuSectionTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.text,
    marginTop: 8,
    marginBottom: 8,
    paddingHorizontal: 8,
  },
  toggleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 8,
  },
  toggleLabels: {
    flexDirection: "row",
    gap: 20,
    flex: 1,
  },
  toggleLabel: {
    fontSize: 15,
    color: colors.textSecondary,
    fontWeight: "500",
  },
  toggleLabelActive: {
    color: colors.text,
    fontWeight: "600",
  },
  message: {
    fontSize: 16,
    textAlign: "center",
    color: colors.textSecondary,
    marginHorizontal: 20,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  emptyText: {
    fontSize: 16,
    color: colors.text,
    marginBottom: 10,
  },
  emptySubtext: {
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: "center",
    marginBottom: 20,
    marginHorizontal: 20,
  },
  photoGridContainer: {
    paddingHorizontal: 10,
  },
  photoListContainer: {
    padding: 0,
  },
  sectionHeader: {
    backgroundColor: colors.cardBackground,
    paddingHorizontal: 16,
    paddingVertical: 10,
    marginTop: 12,
    marginBottom: 4,
    marginHorizontal: 0,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: colors.text,
  },
  // Grid view styles
  gridRow: {
    flexDirection: "row",
    justifyContent: "flex-start",
  },
  photoContainerGrid: {
    flex: 1,
    margin: 5,
    aspectRatio: 1,
    position: "relative",
  },
  photoSelected: {
    opacity: 0.7,
  },
  selectionOverlay: {
    position: "absolute",
    top: 8,
    right: 8,
    zIndex: 10,
  },
  selectionOverlayList: {
    position: "absolute",
    top: 12,
    right: 12,
    zIndex: 10,
  },
  selectionCheckbox: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: "#FFFFFF",
    backgroundColor: "rgba(0, 0, 0, 0.4)",
    justifyContent: "center",
    alignItems: "center",
  },
  selectionCheckboxSelected: {
    backgroundColor: "#007AFF",
    borderColor: "#007AFF",
  },
  photoGrid: {
    width: "100%",
    height: "100%",
    borderRadius: 8,
  },
  photoMetadataGrid: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "rgba(0, 0, 0, 0.7)",
    padding: 4,
    borderBottomLeftRadius: 8,
    borderBottomRightRadius: 8,
  },
  photoTitleGrid: {
    fontSize: 10,
    fontWeight: "600",
    color: "#FFFFFF",
    marginBottom: 1,
  },
  photoLocationGrid: {
    fontSize: 8,
    color: "#E0E0E0",
  },
  // List view styles
  photoContainerList: {
    marginVertical: 8,
    marginHorizontal: 16,
    height: 250,
    position: "relative",
    borderRadius: 12,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  photoList: {
    width: "100%",
    height: "100%",
  },
  photoMetadataList: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "rgba(0, 0, 0, 0.7)",
    padding: 12,
  },
  photoTitleList: {
    fontSize: 16,
    fontWeight: "600",
    color: "#FFFFFF",
    marginBottom: 4,
  },
  photoLocationList: {
    fontSize: 14,
    color: "#E0E0E0",
  },

  button: {
    backgroundColor: "#007AFF",
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
    marginTop: 10,
  },
  buttonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "600",
  },
  fullScreenContainer: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.9)",
    justifyContent: "center",
    alignItems: "center",
  },
  fullScreenHeader: {
    position: "absolute",
    top: 50,
    left: 0,
    right: 0,
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    zIndex: 100,
    elevation: 100,
  },
  editButton: {
    padding: 12,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    borderRadius: 20,
  },
  closeButton: {
    padding: 12,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    borderRadius: 20,
  },
  fullScreenImageContainer: {
    width: "100%",
    height: "100%",
    justifyContent: "center",
    alignItems: "center",
  },
  fullScreenImage: {
    width: "100%",
    height: "100%",
  },
  editModalContainer: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(0, 0, 0, 0.7)",
  },
  editModalContent: {
    backgroundColor: colors.cardBackground,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 30,
    minHeight: 300,
    borderWidth: 2,
    borderColor: "#007AFF",
  },
  editModalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
  },
  editModalTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: colors.text,
  },
  editInputSection: {
    marginBottom: 20,
  },
  editLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.text,
    marginBottom: 8,
  },
  editInput: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    color: colors.text,
    backgroundColor: colors.background,
  },
  editSaveButton: {
    backgroundColor: "#007AFF",
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: "center",
    marginTop: 10,
  },
  editSaveButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "600",
  },
});
