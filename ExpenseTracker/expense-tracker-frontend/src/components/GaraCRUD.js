import React, { useState, useEffect } from "react";
import axios from "axios";

const GaraCRUD = () => {
  const [garet, setGaret] = useState([]);
  const [formData, setFormData] = useState({ emriGares: "", llojiGares: "" });
  const [editingGaraId, setEditingGaraId] = useState(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    fetchGaret();
  }, []);

  const fetchGaret = async () => {
    const token = localStorage.getItem("jwtToken");
    if (!token) {
      setMessage("Authentication required. Please log in.");
      return;
    }

    try {
      const response = await axios.get("https://localhost:7058/api/Gara", {
        headers: { Authorization: `Bearer ${token}` },
      });
      setGaret(response.data?.$values || []);
    } catch (error) {
      console.error("Error fetching garet:", error.response?.data || error.message);
      setMessage("Failed to load garet.");
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage("");

    const token = localStorage.getItem("jwtToken");
    if (!token) {
      setMessage("Authentication required. Please log in.");
      return;
    }

    if (!formData.emriGares || !formData.llojiGares) {
      alert("All fields are required.");
      return;
    }

    try {
      if (editingGaraId) {
        await axios.put(`https://localhost:7058/api/Gara/${editingGaraId}`, formData, {
          headers: { Authorization: `Bearer ${token}` },
        });
        setMessage("Gara updated successfully!");
      } else {
        await axios.post("https://localhost:7058/api/Gara", formData, {
          headers: { Authorization: `Bearer ${token}` },
        });
        setMessage("Gara added successfully!");
      }
      setFormData({ emriGares: "", llojiGares: "" });
      setEditingGaraId(null);
      fetchGaret();
    } catch (error) {
      console.error("Error saving gara:", error.response?.data || error.message);
      setMessage("Failed to save gara.");
    }
  };

  const handleEdit = (gara) => {
    setEditingGaraId(gara.garaID);
    setFormData({
      emriGares: gara.emriGares,
      llojiGares: gara.llojiGares,
    });
  };

  const handleDelete = async (id) => {
    setMessage("");

    const token = localStorage.getItem("jwtToken");
    if (!token) {
      setMessage("Authentication required. Please log in.");
      return;
    }

    try {
      await axios.delete(`https://localhost:7058/api/Gara/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setMessage("Gara deleted successfully!");
      fetchGaret();
    } catch (error) {
      console.error("Error deleting gara:", error.response?.data || error.message);
      setMessage("Failed to delete gara.");
    }
  };

  return (
    <div className="container mt-5">
      <h2 className="text-center">Gara Management</h2>
      {message && <div className="alert alert-info text-center">{message}</div>}
      <form onSubmit={handleSubmit} className="mb-4">
        <div className="row g-3">
          <div className="col-md-6">
            <input
              type="text"
              name="emriGares"
              value={formData.emriGares}
              onChange={handleChange}
              placeholder="Emri Gares"
              className="form-control"
              required
            />
          </div>
          <div className="col-md-6">
            <input
              type="number"
              name="llojiGares"
              value={formData.llojiGares}
              onChange={handleChange}
              placeholder="Lloji Gares"
              className="form-control"
              required
            />
          </div>
          <div className="col-md-12">
            <button type="submit" className="btn btn-primary w-100">
              {editingGaraId ? "Update Gara" : "Add Gara"}
            </button>
          </div>
        </div>
      </form>
      <table className="table table-striped table-bordered">
        <thead>
          <tr>
            <th>Gara ID</th>
            <th>Emri Gares</th>
            <th>Lloji Gares</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {garet.length > 0 ? (
            garet.map((gara) => (
              <tr key={gara.garaID}>
                <td>{gara.garaID}</td>
                <td>{gara.emriGares}</td>
                <td>{gara.llojiGares}</td>
                <td>
                  <button className="btn btn-sm btn-warning me-2" onClick={() => handleEdit(gara)}>
                    Edit
                  </button>
                  <button className="btn btn-sm btn-danger" onClick={() => handleDelete(gara.garaID)}>
                    Delete
                  </button>
                </td>
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan="4" className="text-center">
                No garet found.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
};

export default GaraCRUD;
