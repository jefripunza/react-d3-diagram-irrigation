import { useRef, useEffect } from "react";
import { select } from "d3";

// Props interface for Tabler
interface TablerProps {
  parentWidth?: number;
  parentHeight?: number;
}

// Sample data structure for the Excel-like table
interface CellData {
  value: string | number;
  color?: string;
  backgroundColor?: string;
  bold?: boolean;
}

type TableData = CellData[][];

export default function Tabler({ parentWidth, parentHeight }: TablerProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  
  // Calculate dimensions based on parent props or window size
  const width = parentWidth || window.innerWidth;
  const height = parentHeight ? Math.max(parentHeight - 50, 500) : Math.max(window.innerHeight - 150, 500);
  
  // Grid configuration
  const cellWidth = 100;
  const cellHeight = 30;
  const headerHeight = 40;
  const rowHeaderWidth = 60;
  const numRows = 20;
  const numCols = 12;
  
  // Sample data for the Excel-like table
  const generateSampleData = (): TableData => {
    // Create header row with column labels (A, B, C, ...)
    const headers: CellData[] = Array(numCols + 1).fill(null).map((_, i) => {
      if (i === 0) return { value: "", backgroundColor: "#f0f0f0", bold: true };
      return { 
        value: String.fromCharCode(64 + i), // A, B, C, ...
        backgroundColor: "#f0f0f0", 
        bold: true 
      };
    });
    
    // Create data rows
    const data: TableData = [headers];
    
    // Sample data for the Evapotranspiration table as shown in the image
    const evapotranspirationData = [
      { month: "Nov", day: "1-5", eto: 4.59, rainfall: 3.38 },
      { month: "Nov", day: "6-10", eto: 4.47, rainfall: 4.92 },
      { month: "Nov", day: "11-15", eto: 4.43, rainfall: 4.87 },
      { month: "Nov", day: "16-20", eto: 4.72, rainfall: 4.37 },
      { month: "Nov", day: "21-25", eto: 4.61, rainfall: 4.57 },
      { month: "Nov", day: "26-30", eto: 4.41, rainfall: 4.61 },
      { month: "Dec", day: "1-5", eto: 4.19, rainfall: 4.35 },
      { month: "Dec", day: "6-10", eto: 3.95, rainfall: 4.17 },
      { month: "Dec", day: "11-15", eto: 3.79, rainfall: 4.47 },
      { month: "Dec", day: "16-20", eto: 4.06, rainfall: 4.49 },
      { month: "Dec", day: "21-25", eto: 4.08, rainfall: 4.29 },
    ];
    
    // Add row headers and data
    for (let i = 1; i <= numRows; i++) {
      const row: CellData[] = Array(numCols + 1).fill(null).map((_, j) => {
        if (j === 0) {
          // Row headers (1, 2, 3, ...)
          return { value: i, backgroundColor: "#f0f0f0", bold: true };
        }
        
        // Fill in some sample data for the first few rows
        if (i <= evapotranspirationData.length && j <= 5) {
          const dataRow = evapotranspirationData[i-1];
          
          if (j === 1) return { value: dataRow.month, backgroundColor: i % 2 === 0 ? "#f9f9f9" : "#ffffff" };
          if (j === 2) return { value: dataRow.day, backgroundColor: i % 2 === 0 ? "#f9f9f9" : "#ffffff" };
          if (j === 3) return { value: i, backgroundColor: i % 2 === 0 ? "#f9f9f9" : "#ffffff" };
          if (j === 4) return { 
            value: dataRow.eto, 
            backgroundColor: "#ffcc00", 
            color: "#cc0000",
            bold: true
          };
          if (j === 5) return { value: 2.00, backgroundColor: "#f9f9f9" };
        }
        
        // Empty cells
        return { value: "", backgroundColor: i % 2 === 0 ? "#f9f9f9" : "#ffffff" };
      });
      
      data.push(row);
    }
    
    // Add special header for Evapotranspiration
    data[0][4] = { value: "ETo", backgroundColor: "#ffcc00", bold: true, color: "#cc0000" };
    
    return data;
  };
  
  // Create the Excel-like grid
  useEffect(() => {
    if (!svgRef.current) return;
    
    const svg = select(svgRef.current);
    svg.selectAll("*").remove();
    
    // Create the table data
    const tableData = generateSampleData();
    
    // Set SVG viewBox for better scaling
    const totalWidth = numCols * cellWidth + rowHeaderWidth;
    const totalHeight = numRows * cellHeight + headerHeight;
    
    svg.attr("viewBox", `0 0 ${totalWidth} ${totalHeight}`);
    
    // Create main group for the grid
    const g = svg.append("g")
      .attr("transform", `translate(${rowHeaderWidth}, ${headerHeight})`);
    
    // Add grid lines
    const gridGroup = g.append("g").attr("class", "grid-lines");
    
    // Vertical grid lines
    for (let i = 0; i <= numCols; i++) {
      gridGroup.append("line")
        .attr("x1", i * cellWidth)
        .attr("y1", 0)
        .attr("x2", i * cellWidth)
        .attr("y2", numRows * cellHeight)
        .attr("stroke", "#d0d0d0")
        .attr("stroke-width", 1);
    }
    
    // Horizontal grid lines
    for (let i = 0; i <= numRows; i++) {
      gridGroup.append("line")
        .attr("x1", 0)
        .attr("y1", i * cellHeight)
        .attr("x2", numCols * cellWidth)
        .attr("y2", i * cellHeight)
        .attr("stroke", "#d0d0d0")
        .attr("stroke-width", 1);
    }
    
    // Add cells with data
    const cellsGroup = g.append("g").attr("class", "cells");
    
    // Add header for "Evapotranspiration"
    svg.append("text")
      .attr("x", rowHeaderWidth + 4 * cellWidth)
      .attr("y", 20)
      .attr("text-anchor", "middle")
      .attr("dominant-baseline", "middle")
      .attr("font-size", "14px")
      .attr("font-weight", "bold")
      .attr("fill", "#006600")
      .text("Evapotranspiration");
      
    // Add header for "Rainfall"
    svg.append("text")
      .attr("x", rowHeaderWidth + 8 * cellWidth)
      .attr("y", 20)
      .attr("text-anchor", "middle")
      .attr("dominant-baseline", "middle")
      .attr("font-size", "14px")
      .attr("font-weight", "bold")
      .attr("fill", "#0066cc")
      .text("Rainfall");
    
    // Add cells for each row and column
    for (let i = 0; i < tableData.length; i++) {
      for (let j = 0; j < tableData[i].length; j++) {
        const cell = tableData[i][j];
        const x = (j - 1) * cellWidth; // Adjust for row headers
        const y = i * cellHeight;
        
        // Skip the first cell (0,0) as it's empty
        if (i === 0 && j === 0) continue;
        
        // Add cell background
        cellsGroup.append("rect")
          .attr("x", j === 0 ? -rowHeaderWidth : x)
          .attr("y", y)
          .attr("width", j === 0 ? rowHeaderWidth : cellWidth)
          .attr("height", cellHeight)
          .attr("fill", cell.backgroundColor || "#ffffff")
          .attr("stroke", "#d0d0d0")
          .attr("stroke-width", 1);
        
        // Add cell text
        if (cell.value !== "") {
          cellsGroup.append("text")
            .attr("x", (j === 0 ? -rowHeaderWidth : x) + (j === 0 ? rowHeaderWidth / 2 : cellWidth / 2))
            .attr("y", y + cellHeight / 2)
            .attr("text-anchor", "middle")
            .attr("dominant-baseline", "middle")
            .attr("font-size", "11px")
            .attr("font-weight", cell.bold ? "bold" : "normal")
            .attr("fill", cell.color || "#000000")
            .text(cell.value.toString());
        }
      }
    }
    
    // Grid rendering complete
  }, [width, height, parentWidth, parentHeight]);
  
  return (
    <div style={{ 
      width: "100%", 
      height: "100%", 
      overflow: "auto", 
      padding: "10px",
      backgroundColor: "#ffffff",
      display: "flex",
      flexDirection: "column"
    }}>
      <h3 style={{ margin: "0 0 15px 0", color: "#333" }}>Data Evapotranspiration dan Curah Hujan</h3>
      <div style={{ flex: 1, overflow: "auto", border: "1px solid #ddd" }}>
        <svg
          ref={svgRef}
          width={numCols * cellWidth + rowHeaderWidth}
          height={numRows * cellHeight + headerHeight}
          style={{ 
            display: "block",
            backgroundColor: "#fafafa"
          }}
        />
      </div>
    </div>
  );
}
