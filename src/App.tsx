import PWABadge from "./PWABadge.tsx";
import IrrigationDiagram from "./Irrigation.tsx";
import Tabler from "./Tabler.tsx";
import { useEffect, useState } from "react";

// Tab interface types
type TabType = "irrigation" | "tabler";

// Main App component
const App = () => {
  // State to track window dimensions for responsiveness
  const [windowDimensions, setWindowDimensions] = useState({
    width: window.innerWidth,
    height: window.innerHeight
  });

  // State to track active tab
  const [activeTab, setActiveTab] = useState<TabType>("irrigation");

  // Update dimensions on window resize
  useEffect(() => {
    function handleResize() {
      setWindowDimensions({
        width: window.innerWidth,
        height: window.innerHeight
      });
    }
    
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Tab styles
  const tabStyle = {
    padding: "10px 20px",
    cursor: "pointer",
    borderRadius: "5px 5px 0 0",
    fontWeight: 600,
    marginRight: "5px",
    transition: "background-color 0.3s"
  };

  const activeTabStyle = {
    ...tabStyle,
    backgroundColor: "#fff",
    borderBottom: "3px solid #2196F3",
    color: "#2196F3"
  };

  const inactiveTabStyle = {
    ...tabStyle,
    backgroundColor: "#e0e0e0",
    borderBottom: "3px solid transparent",
    color: "#666"
  };

  return (
    <div
      style={{
        padding: "0",
        fontFamily: "Arial, sans-serif",
        backgroundColor: "#f5f5f5",
        height: "100vh",
        width: "100vw",
        boxSizing: "border-box",
        margin: 0,
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
      }}
    >
      <h1
        style={{
          textAlign: "center",
          color: "#333",
          margin: "10px 0",
          fontSize: windowDimensions.width < 768 ? "1.5rem" : "2rem",
        }}
      >
        Diagram Irigasi Bendungan
      </h1>
      
      {/* Tab navigation */}
      <div style={{ display: "flex", padding: "0 10px" }}>
        <div 
          style={activeTab === "irrigation" ? activeTabStyle : inactiveTabStyle}
          onClick={() => setActiveTab("irrigation")}
        >
          Diagram Irigasi
        </div>
        <div 
          style={activeTab === "tabler" ? activeTabStyle : inactiveTabStyle}
          onClick={() => setActiveTab("tabler")}
        >
          Tabel Data
        </div>
      </div>
      
      {/* Tab content */}
      <div style={{ flex: 1, overflow: "hidden" }}>
        {activeTab === "irrigation" && (
          <IrrigationDiagram 
            parentWidth={windowDimensions.width} 
            parentHeight={windowDimensions.height - 120} // Adjust for header and tabs
          />
        )}
        {activeTab === "tabler" && (
          <Tabler 
            parentWidth={windowDimensions.width} 
            parentHeight={windowDimensions.height - 120} // Adjust for header and tabs
          />
        )}
      </div>
      
      <PWABadge />
    </div>
  );
};

export default App;
