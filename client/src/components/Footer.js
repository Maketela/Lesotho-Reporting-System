
import React from "react";
import { Link } from "react-router-dom";

export default function Footer() {
  return (
    <footer style={{ background: "#0e162b", color: "#a8b3cf", marginTop: "3rem" }}>
      <div className="container grid grid-3" style={{ padding: "2rem 0" }}>
        <div>
          <h3 style={{ color: "#fff" }}>Lesotho Career Platform</h3>
          <p style={{ fontSize: ".9rem", lineHeight: "1.4" }}>
            Empowering students in Lesotho to discover institutions, apply smartly, and get matched to jobs.
          </p>
        </div>

        <div>
          <h4 style={{ color: "#fff" }}>Quick Links</h4>
          <ul style={{ listStyle: "none", padding: 0 }}>
            <li><Link to="/" style={{ color: "#a8b3cf" }}>Home</Link></li>
            <li><Link to="/login" style={{ color: "#a8b3cf" }}>Login</Link></li>
            <li><Link to="/register" style={{ color: "#a8b3cf" }}>Register</Link></li>
          </ul>
        </div>

        <div>
          <h4 style={{ color: "#fff" }}>Contact</h4>
          <p>Email: tselemacheli334@gmail.com</p>
          <p>Phone: +266 6894 7715</p>
        </div>
      </div>
      <div style={{ textAlign: "center", borderTop: "1px solid #223", padding: "1rem", fontSize: ".8rem" }}>
        © {new Date().getFullYear()} Lesotho Career Platform. All rights reserved.
      </div>
    </footer>
  );
}
