import PWABadge from "./PWABadge.tsx";
import IrrigationDiagram from "./Irrigation.tsx";

// Main App component
const App = () => {
  return (
    <div
      style={{
        padding: "20px",
        fontFamily: "Arial, sans-serif",
        backgroundColor: "#f5f5f5",
        minHeight: "100vh",
        // width: "100%", // Ensure full width
        boxSizing: "border-box", // Include padding in width calculation
        margin: 0,
        overflow: "hidden", // Prevent horizontal scrolling
      }}
    >
      <h1
        style={{
          textAlign: "center",
          color: "#333",
          marginBottom: "30px",
        }}
      >
        Diagram Irigasi Bendungan
      </h1>
      <IrrigationDiagram />
      <PWABadge />
    </div>
  );
};

export default App;
