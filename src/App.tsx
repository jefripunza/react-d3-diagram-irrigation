import PWABadge from "./PWABadge.tsx";
import { useRef, useEffect, useState } from "react";
import { select, zoom } from "d3";

// Types for our data
interface Canal {
  key: string;
  name: string;
}

interface Node {
  key: string;
  name: string;
  name_direction?:
    | "top"
    | "bottom"
    | "left"
    | "right"
    | "top-left"
    | "top-right"
    | "bottom-left"
    | "bottom-right"
    | "center";
  type: "Hw" | "Ex" | "Str" | "Rv" | "TB" | null;
  class: string | null;
  e_gate: number;
  offset_x: number | null;
  offset_y: number | null;
  x?: number;
  y?: number;
  fx?: number | null;
  fy?: number | null;
  //
  river_discharge?: number;
  //
  design_discharge?: number;
  current_discharge?: number;
  gate_opening?: number;
  loss_percent?: number;
  //
  area_served?: number;
  demand_rate?: number;
}

/**
 * TODO: Node.key
 * HW: Headworks
 */

/**
 * TODO: Node.type
 * Ex: Excluder
 * Str: Structure
 * Rv: River
 * TB: Tertiary Block
 */

interface PositionedNode extends Node {
  x: number;
  y: number;
}

interface Edge {
  canal_key: string | null;
  canal_name: string | undefined; // foreign key from Canal.key to get Canal.name
  source: string;
  target: string;
  source_key?: string;
  target_key?: string;
  section: string | null;
  direction: string;
  length: number;
}

// Interface for modal data
interface ModalData {
  type: "node" | "edge";
  data: Node | Edge;
  x: number;
  y: number;
}

// Interface for irrigation information
interface IrrigationInfo {
  ppa: string;
  saluran: string;
  tersier: string;
  rencanaPolaTanam: string;
  musimTanam: MusimTanam[];
  pelaksanaanMusimTanam: PelaksanaanMusimTanam[];
  kebutuhanAir: number;
  faktorK: number;
  debitPerintah: number;
}

interface MusimTanam {
  name: string;
  date: string;
  description?: string;
  area?: number;
}

interface PelaksanaanMusimTanam {
  name: string;
  date: string;
  description?: string;
  area?: number;
  kebutuhanAir?: number;
  kehilanganAir?: number;
}

// Irrigation Diagram Component
const IrrigationDiagram = () => {
  const svgRef = useRef<SVGSVGElement>(null);
  const [canals, setCanals] = useState<Canal[]>([]);
  const [nodes, setNodes] = useState<Node[]>([]);
  const [edges, setEdges] = useState<Edge[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modalData, setModalData] = useState<ModalData | null>(null);

  // Diagram dimensions - use full width of the page
  const width =
    window.innerWidth ||
    document.documentElement.clientWidth ||
    document.body.clientWidth;
  const height =
    window.innerHeight ||
    document.documentElement.clientHeight ||
    document.body.clientHeight;

  // Fetch data from JSON files
  const fetchData = async () => {
    try {
      setLoading(true);
      const [
        canalsResponse,
        excluderNodesResponse,
        nodesResponse,
        edgesResponse,
      ] = await Promise.all([
        fetch("/canals.json"),
        fetch("/excluder_nodes.json"),
        fetch("/nodes.json"),
        fetch("/edges.json"),
      ]);

      if (!canalsResponse.ok || !nodesResponse.ok || !edgesResponse.ok) {
        throw new Error("Failed to fetch data");
      }

      const canalsData: Canal[] = await canalsResponse.json();
      const excluderNodesData: Node[] = await excluderNodesResponse.json();
      const nodesData: Node[] = await nodesResponse.json();
      const edgesData: Edge[] = await edgesResponse.json();

      setCanals(canalsData);
      setNodes([
        {
          key: "HW",
          name: "Headworks",
          type: "Hw",
          class: "Hw",
          e_gate: 0,
          offset_x: 0.0,
          offset_y: 0,
          river_discharge: 800,
          design_discharge: 500,
          current_discharge: 450,
          gate_opening: 0.8,
          loss_percent: 2,
        },
        ...excluderNodesData,
        ...nodesData,
      ]);
      setEdges(edgesData);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error occurred");
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    fetchData();
  }, []);

  // Create the diagram
  useEffect(() => {
    if (!svgRef.current || nodes.length === 0 || edges.length === 0) return;

    const svg = select(svgRef.current);
    svg.selectAll("*").remove();

    // Create main group
    const g = svg.append("g").attr("class", "main-group");

    // Create zoom behavior
    const zoomBehavior = zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.1, 4])
      .on("zoom", (event) => {
        g.attr("transform", event.transform);
      });

    svg.call(zoomBehavior);

    // Build adjacency map for hierarchical positioning
    const adjacencyMap = new Map<string, Edge[]>();
    const nodeMap = new Map<string, Node>();

    // Create node map
    nodes.forEach((node) => {
      nodeMap.set(node.key, { ...node });
    });

    // Build adjacency list
    edges.forEach((edge) => {
      if (!adjacencyMap.has(edge.source)) {
        adjacencyMap.set(edge.source, []);
      }
      // const canal = canals.find((c) => c.key === edge.canal_key);
      // edge.canal_name = canal?.name || "";
      adjacencyMap.get(edge.source)!.push(edge);
    });

    // Calculate positions based on direction
    const positionedNodes = new Map<string, { x: number; y: number }>();
    const visited = new Set<string>();

    // First, extract all node offsets for quick lookup
    const nodeOffsets = new Map<string, { offsetX: number; offsetY: number }>();
    nodes.forEach((node) => {
      const offsetX = node.offset_x !== null ? node.offset_x : 0;
      const offsetY = node.offset_y !== null ? node.offset_y : 0;
      nodeOffsets.set(node.key, { offsetX, offsetY });
    });

    // Start from HW (headworks) at center
    const startNode = "HW";
    const centerX = width / 2;
    const centerY = height / 2;

    // Apply offset to starting node
    const startNodeOffset = nodeOffsets.get(startNode) || {
      offsetX: 0,
      offsetY: 0,
    };
    positionedNodes.set(startNode, {
      x: centerX + startNodeOffset.offsetX,
      y: centerY + startNodeOffset.offsetY,
    });

    // BFS to position nodes based on direction
    const queue: string[] = [startNode];
    visited.add(startNode);

    while (queue.length > 0) {
      const currentNodeKey = queue.shift()!;
      const currentPos = positionedNodes.get(currentNodeKey)!;
      const children = adjacencyMap.get(currentNodeKey) || [];

      // Group children by direction to avoid overlapping
      const directionGroups = new Map<string, Edge[]>();
      children.forEach((edge) => {
        if (!directionGroups.has(edge.direction)) {
          directionGroups.set(edge.direction, []);
        }
        directionGroups.get(edge.direction)!.push(edge);
      });

      // Position children based on direction
      directionGroups.forEach((edgesInDirection, direction) => {
        edgesInDirection.forEach((edge, index) => {
          if (!visited.has(edge.target)) {
            visited.add(edge.target);
            queue.push(edge.target);

            // Calculate base position based on direction
            // Current position already includes the parent node's offset
            let newX = currentPos.x;
            let newY = currentPos.y;

            // Double the distance for non-TB nodes
            const targetNode = nodeMap.get(edge.target);
            const baseDistance = edge.length || 50;
            const distance =
              targetNode?.type === "TB" ? baseDistance * 1.7 : baseDistance * 2;

            switch (direction) {
              case "right":
                newX += distance;
                newY += index * 40; // Offset multiple children in same direction
                break;
              case "left":
                newX -= distance;
                newY += index * 40;
                break;
              case "up":
                newY -= distance;
                newX += index * 40;
                break;
              case "down":
                newY += distance;
                newX += index * 40;
                break;
              default:
                newX += distance;
                newY += index * 40;
            }

            // Get target node's offset and apply it
            const targetOffset = nodeOffsets.get(edge.target) || {
              offsetX: 0,
              offsetY: 0,
            };
            positionedNodes.set(edge.target, {
              x: newX + targetOffset.offsetX,
              y: newY + targetOffset.offsetY,
            });
          }
        });
      });
    }

    // Create positioned node data with offsets already applied during BFS
    const nodesCopy: PositionedNode[] = nodes.map((node) => {
      const pos = positionedNodes.get(node.key) || { x: centerX, y: centerY };
      return {
        ...node,
        x: pos.x, // Position already includes offset from BFS
        y: pos.y, // Position already includes offset from BFS
      };
    });

    // Create links data
    const edgesCopy = edges.map((edge) => {
      const sourcePos = positionedNodes.get(edge.source);
      const targetPos = positionedNodes.get(edge.target);
      return {
        ...edge,
        source: sourcePos || { x: centerX, y: centerY },
        target: targetPos || { x: centerX, y: centerY },
        source_key: edge.source,
        target_key: edge.target,
      };
    });

    // Add CSS animation styles for smooth dotted line animation
    svg.append("defs").append("style").text(`
        .animated-line {
          stroke-dasharray: 8 4;
          animation: dash .6s linear infinite;
        }
        @keyframes dash {
          to {
            stroke-dashoffset: -12;
          }
        }
      `);

    // Create links (edges) with smooth animated dotted lines
    g.append("g")
      .attr("class", "links")
      .selectAll("line")
      .data(edgesCopy)
      .enter()
      .append("line")
      .attr("class", "animated-line")
      .attr("x1", (d: any) => d.source.x)
      .attr("y1", (d: any) => d.source.y)
      .attr("x2", (d: any) => d.target.x)
      .attr("y2", (d: any) => d.target.y)
      .attr("stroke", (d) => {
        // Color based on direction
        switch (d.direction) {
          case "right":
            return "#2196F3";
          case "left":
            return "#4CAF50";
          case "up":
            return "#FF9800";
          case "down":
            return "#9C27B0";
          default:
            return "#666";
        }
      })
      .attr("stroke-width", 10)
      .attr("stroke-opacity", 0.8);

    // Create nodes
    const node = g
      .append("g")
      .attr("class", "nodes")
      .selectAll("g")
      .data(nodesCopy)
      .enter()
      .append("g")
      .attr("class", "node")
      .attr("transform", (d: any) => `translate(${d.x},${d.y})`)
      .attr("stroke-width", (d) => {
        // Width based on canal class
        if (d.class === "Division") return 3;
        if (d.class === "DS") return 2.5;
        return 1.5;
      });

    // Node dragging disabled as per requirement

    // Add shapes for nodes based on type or class
    node.each(function (d: PositionedNode) {
      const nodeElement = select(this);

      if (d.type === "TB") {
        // TB nodes as orange rectangles
        nodeElement
          .append("rect")
          .attr("width", 60)
          .attr("height", 35)
          .attr("x", -20)
          .attr("y", -10)
          .attr("fill", "#f97316") // Orange color
          .attr("stroke", "white")
          .attr("stroke-width", 2)
          .attr("rx", 2); // Rounded corners
      } else if (d.type === "Hw" || d.class === "Hw") {
        // Enhanced Dam/Headworks as custom SVG shape
        const damGroup = nodeElement.append("g");

        // Dam base (trapezoid shape)
        damGroup
          .append("path")
          .attr("d", "M-15,-8 L15,-8 L12,8 L-12,8 Z") // Trapezoid shape
          .attr("fill", "#2563eb") // Blue color
          .attr("stroke", "white")
          .attr("stroke-width", 2);

        // Dam top
        damGroup
          .append("rect")
          .attr("width", 34)
          .attr("height", 5)
          .attr("x", -17)
          .attr("y", -13)
          .attr("fill", "#1e40af") // Darker blue
          .attr("stroke", "white")
          .attr("stroke-width", 1);

        // Water pattern at bottom
        damGroup
          .append("path")
          .attr("d", "M-10,4 Q-7,2 -4,4 T0,4 T4,4 T8,4 T12,4")
          .attr("fill", "none")
          .attr("stroke", "#93c5fd") // Light blue
          .attr("stroke-width", 1.5);
      } else if (d.type === "Ex" || d.class === "Ex") {
        // Enhanced Gate/Excluder as custom SVG shape
        const gateGroup = nodeElement.append("g");

        // Gate base (channel)
        gateGroup
          .append("path")
          .attr("d", "M-10,-10 L10,-10 L10,10 L-10,10 Z") // Square shape
          .attr("fill", "#dc2626") // Red color
          .attr("stroke", "white")
          .attr("stroke-width", 1.5);

        // Channel walls (thicker sides)
        gateGroup
          .append("path")
          .attr("d", "M-10,-10 L-10,10 M10,-10 L10,10")
          .attr("stroke", "#991b1b") // Darker red
          .attr("stroke-width", 3);

        // Gate door (vertical rectangle)
        gateGroup
          .append("rect")
          .attr("width", 4)
          .attr("height", 20)
          .attr("x", -2)
          .attr("y", -10)
          .attr("fill", "#f8fafc") // Off-white
          .attr("stroke", "#475569") // Slate color
          .attr("stroke-width", 1);

        // Gate handle
        gateGroup
          .append("circle")
          .attr("cx", 0)
          .attr("cy", 0)
          .attr("r", 2)
          .attr("fill", "#f8fafc")
          .attr("stroke", "#475569")
          .attr("stroke-width", 1);

        // Water level indicators
        gateGroup
          .append("line")
          .attr("x1", -8)
          .attr("y1", 6)
          .attr("x2", -4)
          .attr("y2", 6)
          .attr("stroke", "#93c5fd") // Light blue
          .attr("stroke-width", 1.5);

        gateGroup
          .append("line")
          .attr("x1", 4)
          .attr("y1", 6)
          .attr("x2", 8)
          .attr("y2", 6)
          .attr("stroke", "#93c5fd") // Light blue
          .attr("stroke-width", 1.5);
      } else if (d.type === "Rv") {
        // River as three blue wave lines
        const riverGroup = nodeElement.append("g");

        // Create three wave paths
        const waveHeight = 10;
        const waveWidth = 29;

        // Function to create wave path
        const createWavePath = (yOffset: number) => {
          return `M${-waveWidth / 2},${yOffset} Q${-waveWidth / 4},${
            yOffset - waveHeight
          } 0,${yOffset} T${waveWidth / 2},${yOffset}`;
        };

        // Draw three waves
        riverGroup
          .append("path")
          .attr("d", createWavePath(-4))
          .attr("fill", "none")
          .attr("stroke", "#3b82f6")
          .attr("stroke-width", 1.5);

        riverGroup
          .append("path")
          .attr("d", createWavePath(0))
          .attr("fill", "none")
          .attr("stroke", "#3b82f6")
          .attr("stroke-width", 1.5);

        riverGroup
          .append("path")
          .attr("d", createWavePath(4))
          .attr("fill", "none")
          .attr("stroke", "#3b82f6")
          .attr("stroke-width", 1.5);
      } else {
        // Other nodes as circles
        nodeElement
          .append("circle")
          .attr("r", 6)
          .attr("fill", "#059669") // Green for regular nodes
          .attr("stroke", "white")
          .attr("stroke-width", 2);
      }
    });

    // Add labels to nodes
    node.each(function (d: PositionedNode) {
      const nodeElement = select(this);
      const labelText =
        d?.name?.length > 15 ? d.name.substring(0, 12) + "..." : d.name;

      // Get name_direction or default to "top"
      let nameDirection = d.name_direction || "top";

      // Force center for TB nodes
      if (d.type === "TB") {
        nameDirection = "center";
      }

      // Calculate position and alignment based on name_direction
      let xPos = 0;
      let yPos = -15; // Default for top
      let textAnchor = "middle";

      switch (nameDirection) {
        case "top":
          yPos = -15;
          xPos = 0;
          textAnchor = "middle";
          break;
        case "bottom":
          yPos = 25;
          xPos = 0;
          textAnchor = "middle";
          break;
        case "left":
          xPos = -15;
          yPos = 0;
          textAnchor = "end";
          break;
        case "right":
          xPos = 15;
          yPos = 0;
          textAnchor = "start";
          break;
        case "top-left":
          xPos = -10;
          yPos = -15;
          textAnchor = "end";
          break;
        case "top-right":
          xPos = 10;
          yPos = -15;
          textAnchor = "start";
          break;
        case "bottom-left":
          xPos = -10;
          yPos = 20;
          textAnchor = "end";
          break;
        case "bottom-right":
          xPos = 10;
          yPos = 20;
          textAnchor = "start";
          break;
        case "center":
          // For TB nodes or any node that wants centered text
          xPos = 0;
          yPos = 0; // Center for other nodes
          if (d.type === "TB") {
            xPos = 10;
            yPos = 5; // Center in the rectangle
          }
          textAnchor = "middle";
          break;
      }

      let fontSize = "10px";
      if (["Hw", "Ex", "Str"].includes(d.type as string)) fontSize = "14px";

      nodeElement
        .append("text")
        .text(labelText)
        .attr("x", xPos)
        .attr("y", yPos)
        .attr("text-anchor", textAnchor)
        .attr("font-size", fontSize)
        .attr("font-family", "Arial, sans-serif")
        .attr("fill", "#333")
        .attr("font-weight", "bold");

      if (d.type === "TB") {
        if (d.area_served) console.log("TB", { d });
        nodeElement
          .append("text")
          .text(`${d?.area_served || 0} Ha.`)
          .attr("x", xPos)
          .attr("y", yPos + 13)
          .attr("text-anchor", textAnchor)
          .attr("font-size", "10px")
          .attr("font-family", "Arial, sans-serif")
          .attr("fill", "#333")
          .attr("font-weight", "bold");
      }
    });

    // Add tooltips
    node.append("title").text((d: PositionedNode) => `${d.name} (${d.key})`);

    // Add click event to nodes
    node.on("click", (event, d: PositionedNode) => {
      event.stopPropagation();
      setModalData({
        type: "node",
        data: d,
        x: event.pageX,
        y: event.pageY,
      });
    });

    // Add click event to edges
    g.select(".links")
      .selectAll("line")
      .on("click", (event, d: any) => {
        event.stopPropagation();

        // Debug the edge data structure
        console.log("Edge clicked:", d);

        // Extract source and target keys properly
        let sourceKey = "";
        let targetKey = "";

        // Handle different data structures that might come from D3
        if (typeof d.source === "object" && d.source !== null) {
          sourceKey = d.source.key || d.source_key || "";
        } else {
          sourceKey = d.source_key || d.source || "";
        }

        if (typeof d.target === "object" && d.target !== null) {
          targetKey = d.target.key || d.target_key || "";
        } else {
          targetKey = d.target_key || d.target || "";
        }

        // Find the canal information
        const canal = canals.find((c) => c.key === d.canal_key);

        const edgeData: Edge = {
          canal_key: d.canal_key || "",
          canal_name: canal?.name || "",
          source:
            typeof d.source === "object" ? d.source.key || "" : d.source || "",
          target:
            typeof d.target === "object" ? d.target.key || "" : d.target || "",
          source_key: sourceKey,
          target_key: targetKey,
          section: d.section,
          direction: d.direction,
          length: d.length,
        };

        console.log("Processed edge data:", edgeData);

        setModalData({
          type: "edge",
          data: edgeData,
          x: event.pageX,
          y: event.pageY,
        });
      });
  }, [nodes, edges, width, height]);

  if (loading) {
    return (
      <div
        style={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          height: "400px",
          fontSize: "18px",
        }}
      >
        Loading irrigation data...
      </div>
    );
  }

  if (error) {
    return (
      <div
        style={{
          color: "red",
          textAlign: "center",
          padding: "20px",
          fontSize: "16px",
        }}
      >
        Error: {error}
      </div>
    );
  }

  return (
    <div style={{ width: "100%", height: "100%", position: "relative" }}>
      <div style={{ marginBottom: "10px", fontSize: "14px", color: "#666" }}>
        <strong>Legend:</strong>
        <span style={{ marginLeft: "20px" }}>🔵 Left Canal</span>
        <span style={{ marginLeft: "20px" }}>🟢 Right Canal</span>
        <span style={{ marginLeft: "20px" }}>🔴 Headworks</span>
        <span style={{ marginLeft: "20px" }}>
          | Drag nodes to rearrange | Scroll to zoom
        </span>
      </div>
      <svg
        ref={svgRef}
        width={width}
        height={height}
        style={{
          border: "1px solid #ddd",
          borderRadius: "4px",
          backgroundColor: "#fafafa",
        }}
      ></svg>
      <div style={{ marginTop: "10px", fontSize: "12px", color: "#888" }}>
        Nodes: {nodes.length} | Edges: {edges.length}
      </div>

      {/* Modal overlay that doesn't block interaction */}
      <div
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          pointerEvents: "none", // This makes the overlay not block interactions
        }}
      >
        <InfoModal
          modalData={modalData}
          setModalData={setModalData}
          nodes={nodes}
        />
      </div>
    </div>
  );
};

// Modal component
interface InfoModalProps {
  modalData: ModalData | null;
  setModalData: (modalData: ModalData | null) => void;
  nodes: Node[];
}
const InfoModal = ({ modalData, setModalData, nodes }: InfoModalProps) => {
  if (!modalData) return null;

  const { type, data } = modalData;
  const [showMusimTanam, setShowMusimTanam] = useState(true);

  const toggleMusimTanam = () => {
    setShowMusimTanam(!showMusimTanam);
  };

  // Hardcoded irrigation info data to match the image
  const irrigationInfo: IrrigationInfo = {
    ppa: "PPA:",
    saluran: "Sal. Tabo Tabo",
    tersier: "Tersier T 3 ka2",
    rencanaPolaTanam: "Rencana Pola Tanam",
    musimTanam: [
      {
        name: "Musim Tanam 1",
        date: "16-03-2025",
        description: "Luas tanam Padi",
        area: 30.0,
      },
      { name: "Musim Tanam 2", date: "01-08-2025" },
      { name: "Musim Tanam 3", date: "16-12-2025" },
    ],
    pelaksanaanMusimTanam: [
      {
        name: "Musim Tanam 3",
        date: "02-08-2025",
        description: "Pengolahan Padi",
        area: 2.0,
        kebutuhanAir: 2.7,
        kehilanganAir: 25,
      },
    ],
    kebutuhanAir: 3.5,
    faktorK: 0.0,
    debitPerintah: 0.0,
  };

  // Style for the modal header
  const headerStyle: React.CSSProperties = {
    backgroundColor: "#f5f5f5",
    padding: "10px",
    margin: "-15px -15px 10px -15px",
    borderTopLeftRadius: "4px",
    borderTopRightRadius: "4px",
    borderBottom: "1px solid #ddd",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
  };

  // Style for the blue header
  const blueHeaderStyle: React.CSSProperties = {
    backgroundColor: "#00539f",
    color: "white",
    padding: "10px",
    margin: "0 -15px",
  };

  // Style for dropdown
  const dropdownStyle: React.CSSProperties = {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "8px 0",
    borderBottom: "1px solid #eee",
    color: "#0277bd",
    fontWeight: "bold",
    cursor: "pointer",
  };

  // Style for table rows
  const rowStyle: React.CSSProperties = {
    display: "flex",
    justifyContent: "space-between",
    padding: "4px 0",
  };

  // Display irrigation info for nodes
  const key = (modalData.data as PositionedNode).key;
  if (type === "node") {
    const data = nodes.find((node) => node.key === key) as Node;
    return (
      <div
        style={{
          position: "fixed",
          top: "20px",
          left: "20px",
          backgroundColor: "white",
          border: "1px solid #ccc",
          borderRadius: "4px",
          padding: "15px",
          boxShadow: "0 2px 10px rgba(0,0,0,0.1)",
          zIndex: 1000,
          width: "300px",
          pointerEvents: "auto", // Ensures the modal can receive mouse events
          fontFamily: "Arial, sans-serif",
          fontSize: "14px",
          color: "#0277bd",
        }}
      >
        <div style={headerStyle}>
          <div
            style={{
              fontSize: "16px",
              fontWeight: "bold",
            }}
          >
            Informasi
          </div>
          <button
            onClick={() => setModalData(null)}
            style={{
              backgroundColor: "transparent",
              border: "none",
              cursor: "pointer",
              fontSize: "16px",
              fontWeight: "bold",
              color: "#0277bd",
            }}
            className="hover:bg-red-200"
          >
            ×
          </button>
        </div>

        <div>
          {/* <div style={{ marginBottom: "10px" }}>{irrigationInfo.ppa}</div> */}
          <div style={blueHeaderStyle}>
            <div>{data.key}</div>
            <div style={{ fontSize: "18px", fontWeight: "bold" }}>
              {data.type === "Str"
                ? "Struktur Bangunan - "
                : data.type === "Rv"
                ? "Sungai - "
                : data.type === "TB"
                ? "Tersier - "
                : ""}
              {data.name}
            </div>
          </div>

          <div
            style={dropdownStyle}
            onClick={toggleMusimTanam}
            role="button"
            tabIndex={0}
          >
            <div>{irrigationInfo.rencanaPolaTanam}</div>
            <div style={{ cursor: "pointer" }}>
              {showMusimTanam ? "▼" : "▶"}
            </div>
          </div>

          {showMusimTanam &&
            irrigationInfo.musimTanam.map((mt, index) => (
              <div key={index}>
                <div style={rowStyle}>
                  <div style={{ fontWeight: "bold", color: "#0277bd" }}>
                    {mt.name}
                  </div>
                  <div>{mt.date}</div>
                </div>
                {mt.description && (
                  <div
                    style={{
                      paddingLeft: "15px",
                      display: "flex",
                      justifyContent: "space-between",
                    }}
                  >
                    <div>• {mt.description}</div>
                    {mt.area && (
                      <div style={{ color: "#0277bd" }}>
                        {Number(data.area_served).toFixed(1)} Ha.
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}

          <div style={{ marginTop: "10px" }}>Pelaksanaan Musim Tanam</div>

          {irrigationInfo.pelaksanaanMusimTanam.map((pmt, index) => (
            <div key={index}>
              <div style={rowStyle}>
                <div style={{ fontWeight: "bold", color: "#0277bd" }}>
                  {pmt.name}
                </div>
                <div>{pmt.date}</div>
              </div>
              <div
                style={{
                  paddingLeft: "15px",
                  display: "flex",
                  justifyContent: "space-between",
                }}
              >
                <div>• Luas tanam Padi</div>
                {pmt.area && (
                  <div style={{ color: "#0277bd" }}>
                    {pmt.area.toFixed(1)} Ha.
                  </div>
                )}
              </div>
              {pmt.kebutuhanAir && (
                <div
                  style={{
                    paddingLeft: "15px",
                    display: "flex",
                    justifyContent: "space-between",
                  }}
                >
                  <div>Kebutuhan Air</div>
                  <div style={{ color: "#0277bd" }}>
                    {pmt.kebutuhanAir} Lt/dt
                  </div>
                </div>
              )}
              {pmt.kehilanganAir && (
                <div
                  style={{
                    paddingLeft: "15px",
                    display: "flex",
                    justifyContent: "space-between",
                  }}
                >
                  <div>• Kehilangan Air Tersier</div>
                  <div>{pmt.kehilanganAir} %</div>
                </div>
              )}
            </div>
          ))}

          <div style={rowStyle}>
            <div>Kebutuhan Air di Sadap</div>
            <div style={{ color: "#0277bd" }}>
              {irrigationInfo.kebutuhanAir} Lt/dt
            </div>
          </div>

          <div style={rowStyle}>
            <div>Faktor K</div>
            <div>{irrigationInfo.faktorK.toFixed(2)}</div>
          </div>

          <div style={{ ...rowStyle, color: "#0277bd", fontWeight: "bold" }}>
            <div>Debit Perintah</div>
            <div>{irrigationInfo.debitPerintah.toFixed(1)} Lt/dt</div>
          </div>
        </div>
      </div>
    );
  }
  // Find source and target nodes using source_key and target_key
  // If source_key/target_key are empty, try using source/target directly
  const sourceKey =
    (modalData.data as Edge).source_key || (modalData.data as Edge).source;
  const targetKey =
    (modalData.data as Edge).target_key || (modalData.data as Edge).target;

  const sourceNode = nodes.find((n) => n.key === sourceKey);
  const targetNode = nodes.find((n) => n.key === targetKey);

  console.log("Looking for nodes:", {
    sourceKey,
    targetKey,
    sourceNode,
    targetNode,
    allNodes: nodes.map((n) => ({ key: n.key, name: n.name })),
  });
  // For edges, show a simpler info panel
  return (
    <div
      style={{
        position: "fixed",
        top: "20px",
        left: "20px",
        backgroundColor: "white",
        border: "1px solid #ccc",
        borderRadius: "4px",
        padding: "15px",
        boxShadow: "0 2px 10px rgba(0,0,0,0.1)",
        zIndex: 1000,
        width: "300px",
        pointerEvents: "auto",
        fontFamily: "Arial, sans-serif",
        fontSize: "14px",
        color: "#0277bd",
      }}
    >
      <div style={headerStyle}>
        <div
          style={{
            fontSize: "16px",
            fontWeight: "bold",
          }}
        >
          Informasi Saluran
        </div>
        <button
          onClick={() => setModalData(null)}
          style={{
            backgroundColor: "transparent",
            border: "none",
            cursor: "pointer",
            fontSize: "16px",
            fontWeight: "bold",
            color: "#0277bd",
          }}
        >
          ×
        </button>
      </div>

      <div>
        <div style={rowStyle}>
          <div>Nama Saluran:</div>
          <div>{(data as Edge).canal_name || "N/A"}</div>
        </div>
        <div style={rowStyle}>
          <div>Dari:</div>
          <div>{sourceNode?.name || (data as Edge).source}</div>
        </div>
        <div style={rowStyle}>
          <div>Ke:</div>
          <div>{targetNode?.name || (data as Edge).target}</div>
        </div>
        <div style={rowStyle}>
          <div>Panjang:</div>
          <div>{(data as Edge).length} m</div>
        </div>
      </div>
    </div>
  );
};

// Main App component
const App = () => {
  return (
    <div
      style={{
        padding: "20px",
        fontFamily: "Arial, sans-serif",
        backgroundColor: "#f5f5f5",
        minHeight: "100vh",
        width: "100%", // Ensure full width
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
