import React, { useEffect, useState } from "react";
import {
  collection,
  getDocs,
  deleteDoc,
  doc,
  setDoc,
} from "firebase/firestore";
import { db } from "../../firebase";
import { saveAs } from "file-saver";
import Loading from "../../components/Loading";

export default function AdminDashboard() {
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    users: 0,
    institutions: 0,
    courses: 0,
    applications: 0,
    jobs: 0,
    companies: 0,
  });

  const [institutions, setInstitutions] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [students, setStudents] = useState([]);

  const [expanded, setExpanded] = useState(null);
  const [facultyInputs, setFacultyInputs] = useState({});

  // ----------------------------------------------------------------
  // LOAD DATA
  // ----------------------------------------------------------------
  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const usersSnap = await getDocs(collection(db, "users"));
        const allUsers = usersSnap.docs.map((d) => ({ id: d.id, ...d.data() }));

        const institutionsList = allUsers.filter((u) => u.role === "institution");
        const companiesList = allUsers.filter((u) => u.role === "company");
        const studentsList = allUsers.filter((u) => u.role === "student");

        let totalCourses = 0;
        let totalJobs = 0;
        let totalApplications = 0;

        for (const inst of institutionsList) {
          const coursesSnap = await getDocs(collection(db, "users", inst.id, "courses"));
          totalCourses += coursesSnap.size;
          inst.courseCount = coursesSnap.size;
        }

        for (const comp of companiesList) {
          const jobsSnap = await getDocs(collection(db, "users", comp.id, "jobs"));
          totalJobs += jobsSnap.size;
          comp.jobCount = jobsSnap.size;
        }

        for (const stu of studentsList) {
          const appsSnap = await getDocs(collection(db, "users", stu.id, "applications"));
          totalApplications += appsSnap.size;
          stu.applicationCount = appsSnap.size;
        }

        setStats({
          users: allUsers.length,
          institutions: institutionsList.length,
          courses: totalCourses,
          applications: totalApplications,
          jobs: totalJobs,
          companies: companiesList.length,
        });

        setInstitutions(institutionsList);
        setCompanies(companiesList);
        setStudents(studentsList);
      } catch (err) {
        console.error("Error loading admin data:", err);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  // ----------------------------------------------------------------
  // DELETE
  // ----------------------------------------------------------------
  const handleDelete = async (type, id) => {
    const confirmMsg = `Delete ${type}? This will remove all nested data.`;
    if (!window.confirm(confirmMsg)) return;

    try {
      // Recursively delete known subcollections for each type
      const deleteAllDocs = async (colPathSegments) => {
        const colRef = collection(db, ...colPathSegments);
        const snap = await getDocs(colRef);
        const promises = snap.docs.map((d) => deleteDoc(d.ref));
        await Promise.all(promises);
      };

      if (type === "institution") {
        await Promise.all([
          deleteAllDocs(["users", id, "courses"]),
          deleteAllDocs(["users", id, "faculties"]),
        ]);
      } else if (type === "company") {
        await deleteAllDocs(["users", id, "jobs"]);
      } else if (type === "student") {
        await Promise.all([
          deleteAllDocs(["users", id, "results"]),
          deleteAllDocs(["users", id, "applications"]),
          deleteAllDocs(["users", id, "notifications"]),
        ]);
      }

      // Finally delete the user document
      await deleteDoc(doc(db, "users", id));

      if (type === "institution") setInstitutions((prev) => prev.filter((i) => i.id !== id));
      if (type === "company") setCompanies((prev) => prev.filter((c) => c.id !== id));
      if (type === "student") setStudents((prev) => prev.filter((s) => s.id !== id));
    } catch (err) {
      console.error(`Failed to delete ${type}:`, err);
      alert("Failed to delete. Check console for details.");
    }
  };

  // ----------------------------------------------------------------
  // EXPAND / VIEW DETAILS
  // ----------------------------------------------------------------
  const toggleExpand = async (type, id) => {
    if (expanded?.id === id && expanded?.type === type) {
      setExpanded(null);
      return;
    }

    try {
      let details = [];
      if (type === "institution") {
        const snap = await getDocs(collection(db, "users", id, "courses"));
        details = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      } else if (type === "institution-faculties") {
        const snap = await getDocs(collection(db, "users", id, "faculties"));
        details = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      } else if (type === "company") {
        const snap = await getDocs(collection(db, "users", id, "jobs"));
        details = snap.docs.map((d) => d.data());
      } else if (type === "student") {
        const snap = await getDocs(collection(db, "users", id, "results"));
        details = snap.docs.map((d) => d.data());
      } else if (type === "student-applications") {
        const snap = await getDocs(collection(db, "users", id, "applications"));
        details = snap.docs.map((d) => d.data());
      }
      setExpanded({ type, id, details });
    } catch (err) {
      console.error(`Failed to fetch ${type} details:`, err);
    }
  };

  // ----------------------------------------------------------------
  // ADD FACULTY
  // ----------------------------------------------------------------
  const addFaculty = async (institutionId) => {
    const name = facultyInputs[institutionId]?.trim();
    if (!name) return alert("Enter faculty name first.");
    try {
      const ref = doc(collection(db, "users", institutionId, "faculties"));
      await setDoc(ref, { name, createdAt: new Date() });
      setFacultyInputs((prev) => ({ ...prev, [institutionId]: "" }));
      toggleExpand("institution-faculties", institutionId);
    } catch (err) {
      console.error("Failed to add faculty:", err);
    }
  };

  // ----------------------------------------------------------------
  // DELETE FACULTY
  // ----------------------------------------------------------------
  const deleteFaculty = async (institutionId, facultyId) => {
    if (!window.confirm("Delete this faculty?")) return;
    try {
      await deleteDoc(doc(db, "users", institutionId, "faculties", facultyId));
      toggleExpand("institution-faculties", institutionId);
    } catch (err) {
      console.error("Failed to delete faculty:", err);
    }
  };

  // ----------------------------------------------------------------
  // EXPORT CSV
  // ----------------------------------------------------------------
  const sanitizeForCSV = (value) => {
    const str = (value ?? "").toString();
    if (str.includes(",") || str.includes('"') || str.includes("\n")) {
      return '"' + str.replace(/"/g, '""') + '"';
    }
    return str;
  };

  const exportCSV = async (type = "applications") => {
    try {
      if (type === "applications") {
        const rows = [["student", "course", "institution", "status", "createdAt"]];
        const usersSnap = await getDocs(collection(db, "users"));
        for (let u of usersSnap.docs) {
          const appsSnap = await getDocs(collection(db, "users", u.id, "applications"));
          for (let a of appsSnap.docs) {
            const data = a.data();
            const studentName =
              data.studentName ||
              u.data()?.name ||
              u.data()?.displayName ||
              u.data()?.email ||
              u.id;
            const courseName = data.courseName || data.targetName || "";
            const institutionName = data.institutionName || "";
            rows.push([
              sanitizeForCSV(studentName),
              sanitizeForCSV(courseName),
              sanitizeForCSV(institutionName),
              sanitizeForCSV(data.status || ""),
              data.createdAt
                ? new Date(data.createdAt.seconds * 1000).toISOString()
                : "",
            ]);
          }
        }
        const csv = rows.map((r) => r.join(",")).join("\n");
        saveAs(
          new Blob([csv], { type: "text/csv;charset=utf-8;" }),
          "applications.csv"
        );
      } else if (type === "jobs") {
        const rows = [["company", "title", "createdAt"]];
        for (const comp of companies) {
          const jobsSnap = await getDocs(collection(db, "users", comp.id, "jobs"));
          for (const j of jobsSnap.docs) {
            const d = j.data();
            rows.push([
              sanitizeForCSV(comp.name || comp.email || comp.id),
              sanitizeForCSV(d.title || ""),
              d.createdAt
                ? new Date(d.createdAt.seconds * 1000).toISOString()
                : "",
            ]);
          }
        }
        const csv = rows.map((r) => r.join(",")).join("\n");
        saveAs(new Blob([csv], { type: "text/csv;charset=utf-8;" }), "jobs.csv");
      }
    } catch (err) {
      console.error("Export failed:", err);
    }
  };

  // ----------------------------------------------------------------
  // RENDER
  // ----------------------------------------------------------------
  if (loading)
    return <Loading fullScreen={true} message="Loading Admin Dashboard..." />;

  return (
    <div className="container" style={{ padding: 24, fontFamily: "sans-serif" }}>
      <header
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 20,
        }}
      >
        <h2>Admin Dashboard</h2>
        <div>
          <button onClick={() => exportCSV("applications")}>
            Export Applications
          </button>{" "}
          <button onClick={() => exportCSV("jobs")}>Export Jobs</button>
        </div>
      </header>

      <section
        style={{
          display: "flex",
          gap: 12,
          marginBottom: 24,
          flexWrap: "wrap",
        }}
      >
        {Object.entries(stats).map(([key, val]) => (
          <div
            key={key}
            style={{
              flex: "1 1 150px",
              padding: 16,
              borderRadius: 8,
              boxShadow: "0 2px 5px rgba(0,0,0,0.1)",
              textAlign: "center",
              background: "#0e162b",
            }}
          >
            <div style={{ textTransform: "capitalize" }}>{key}</div>
            <strong style={{ fontSize: 20 }}>{val}</strong>
          </div>
        ))}
      </section>

      <section
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
          gap: 20,
        }}
      >
        {/* Institutions */}
        <div style={cardStyle}>
          <h3>Institutions</h3>
          {institutions.map((i) => (
            <div key={i.id} style={itemStyle}>
              <div>
                <strong>{i.name || i.email}</strong>
                <div style={{ fontSize: 12, color: "#999" }}>
                  Courses: {i.courseCount || 0}
                </div>
              </div>
              <div style={{ marginTop: 6 }}>
                <button onClick={() => toggleExpand("institution", i.id)}>
                  View Courses
                </button>{" "}
                <button onClick={() => toggleExpand("institution-faculties", i.id)}>
                  View Faculties
                </button>{" "}
                <button className="btn-danger" onClick={() => handleDelete("institution", i.id)}>
                  Delete
                </button>
              </div>

              {expanded?.id === i.id && expanded.type === "institution" && (
                <ul style={subListStyle}>
                  {expanded.details.length === 0 ? (
                    <li>No courses found.</li>
                  ) : (
                    expanded.details.map((c, idx) => (
                      <li key={idx}>{c.name || "Untitled Course"}</li>
                    ))
                  )}
                </ul>
              )}

              {expanded?.id === i.id && expanded.type === "institution-faculties" && (
                <div style={{ marginTop: 8 }}>
                  <input
                    value={facultyInputs[i.id] || ""}
                    onChange={(e) =>
                      setFacultyInputs((prev) => ({
                        ...prev,
                        [i.id]: e.target.value,
                      }))
                    }
                    placeholder="New Faculty Name"
                    style={{
                      padding: 6,
                      borderRadius: 4,
                      border: "1px solid #ccc",
                      marginRight: 6,
                    }}
                  />
                  <button onClick={() => addFaculty(i.id)}>Add Faculty</button>

                  <ul style={subListStyle}>
                    {expanded.details.length === 0 ? (
                      <li>No faculties found.</li>
                    ) : (
                      expanded.details.map((f, idx) => (
                        <li key={idx}>
                          {f.name || "Unnamed Faculty"}
                          <button
                            className="btn-danger btn-small"
                            onClick={() => deleteFaculty(i.id, f.id)}
                          >
                            Delete
                          </button>
                        </li>
                      ))
                    )}
                  </ul>
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Companies */}
        <div style={cardStyle}>
          <h3>Companies</h3>
          {companies.map((c) => (
            <div key={c.id} style={itemStyle}>
              <div>
                <strong>{c.name || c.email}</strong>
                <div style={{ fontSize: 12, color: "#999" }}>
                  Jobs: {c.jobCount || 0}
                </div>
              </div>
              <div style={{ marginTop: 6 }}>
                <button onClick={() => toggleExpand("company", c.id)}>
                  View Jobs
                </button>{" "}
                <button className="btn-danger" onClick={() => handleDelete("company", c.id)}>
                  Delete
                </button>
              </div>
              {expanded?.id === c.id && expanded.type === "company" && (
                <ul style={subListStyle}>
                  {expanded.details.length === 0 ? (
                    <li>No jobs found.</li>
                  ) : (
                    expanded.details.map((j, idx) => (
                      <li key={idx}>{j.title || "Untitled Job"}</li>
                    ))
                  )}
                </ul>
              )}
            </div>
          ))}
        </div>

        {/* Students */}
        <div style={cardStyle}>
          <h3>Students</h3>
          {students.map((s) => (
            <div key={s.id} style={itemStyle}>
              <div>
                <strong>{s.name || s.email}</strong>
                <div style={{ fontSize: 12, color: "#999" }}>
                  Applications: {s.applicationCount || 0}
                </div>
              </div>
              <div style={{ marginTop: 6 }}>
                <button onClick={() => toggleExpand("student", s.id)}>
                  View Results
                </button>{" "}
                <button onClick={() => toggleExpand("student-applications", s.id)}>
                  View Applications
                </button>{" "}
                <button className="btn-danger" onClick={() => handleDelete("student", s.id)}>Delete</button>
              </div>
              {expanded?.id === s.id && expanded.type === "student" && (
                <ul style={subListStyle}>
                  {expanded.details.length === 0 ? (
                    <li>No results found.</li>
                  ) : (
                    expanded.details.map((r, idx) => (
                      <li key={idx}>
                        {(r.subject || "Subject")} — <strong>{r.grade || ""}</strong>
                      </li>
                    ))
                  )}
                </ul>
              )}
              {expanded?.id === s.id && expanded.type === "student-applications" && (
                <ul style={subListStyle}>
                  {expanded.details.length === 0 ? (
                    <li>No applications found.</li>
                  ) : (
                    expanded.details.map((a, idx) => (
                      <li key={idx}>
                        {(a.courseName || a.targetName || "Course")} — {a.status || "pending"}
                      </li>
                    ))
                  )}
                </ul>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

const cardStyle = {
  background: "#0e162b",
  padding: 16,
  borderRadius: 8,
  boxShadow: "0 2px 5px rgba(0,0,0,0.1)",
};

const itemStyle = {
  borderBottom: "1px solid #eee",
  paddingBottom: 8,
  marginBottom: 8,
};

const subListStyle = {
  background: "#0e162b",
  borderRadius: 6,
  padding: 8,
  marginTop: 8,
  listStyle: "disc inside",
};
