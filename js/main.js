function get(id) {
  return document.getElementById(id);
}

const modal = get("addContactModal");
const form = get("contactForm");
const search = get("searchInput");
let contacts = [];
let editing = -1;
let photo = "";
let lastActivity = "No recent changes.";

try {
  contacts = JSON.parse(localStorage.getItem("contactHub")) || [];
} catch {
  contacts = [];
}

// Save changes before updating the dashboard.
function saveChanges(updated) {
  try {
    localStorage.setItem("contactHub", JSON.stringify(updated));
  } catch {
    let message =
      "Browser storage is full or disabled. Your changes were not saved.";
    if (modal.open) get("saveError").textContent = message;
    else Swal.fire("Unable to save", message, "error");
    return false;
  }
  contacts = updated;
  displayContacts();
  return true;
}

function success(title, message) {
  lastActivity = message;
  Swal.fire({
    icon: "success",
    title: title,
    text: message,
    timer: 1500,
    showConfirmButton: false,
  });
}

function showActivity() {
  Swal.fire({
    title: "Notifications",
    text: lastActivity,
    confirmButtonColor: "#7037f5",
  });
}

// A photo is optional. Use the initials if there is no photo.
function showAvatar(box, person) {
  if (person.photo) {
    let image = document.createElement("img");
    image.alt = "";
    image.src = person.photo;
    box.replaceChildren(image);
  } else {
    let words = person.name.split(" ");
    let initials = words[0][0];
    if (words.length > 1) initials += words[words.length - 1][0];
    box.textContent = initials.toUpperCase();
  }
}

function createCard(person, index) {
  let card = get("card").content.firstElementChild.cloneNode(true);
  showAvatar(card.querySelector(".initials"), person);
  card.querySelector("h3").textContent = person.name;
  card.querySelector(".number").textContent = person.phone;
  card.querySelector(".email").textContent = person.email;
  card.querySelector(".email").parentElement.hidden = !person.email;
  card.querySelector(".address").textContent = person.address;
  card.querySelector(".address").parentElement.hidden = !person.address;
  card.querySelector(".call").href = "tel:" + person.phone;
  card.querySelector(".send").href = "mailto:" + person.email;
  card.querySelector(".send").hidden = !person.email;

  let group = card.querySelector(".group");
  group.textContent = person.group;
  group.hidden = !person.group;
  if (person.group) group.classList.add(person.group);
  card.querySelector(".urgent").hidden = !person.emergency;
  card.querySelector(".tags").hidden = !person.group && !person.emergency;
  card.querySelector(".avatar .gold").hidden = !person.favorite;
  card.querySelector(".avatar .red").hidden = !person.emergency;

  let star = card.querySelector(".favorite");
  let heart = card.querySelector(".emergency");
  star.setAttribute("aria-pressed", person.favorite);
  heart.setAttribute("aria-pressed", person.emergency);
  if (person.emergency) heart.firstElementChild.className = "fa-pulse";

  star.onclick = function () {
    toggleFlag(index, "favorite");
  };
  heart.onclick = function () {
    toggleFlag(index, "emergency");
  };
  card.querySelector(".edit").onclick = function () {
    openContact(index);
  };
  card.querySelector(".delete").onclick = function () {
    deleteContact(index);
  };
  return card;
}

function addShortcut(list, person) {
  let item = get("quickCard").content.firstElementChild.cloneNode(true);
  showAvatar(item.querySelector(".initials"), person);
  item.querySelector("h4").textContent = person.name;
  item.querySelector("p").textContent = person.phone;
  item.querySelector("a").href = "tel:" + person.phone;
  item.querySelector("a").setAttribute("aria-label", "Call " + person.name);
  list.append(item);
}

function displayContacts() {
  let list = get("contactsList");
  let favorites = get("favoritesList");
  let emergency = get("emergencyList");
  list.replaceChildren();
  favorites.replaceChildren();
  emergency.replaceChildren();
  let query = search.value.trim().toLowerCase();
  let ordered = contacts.slice();
  if (get("order").value === "name") {
    ordered.sort(function (a, b) {
      return a.name.localeCompare(b.name);
    });
  }

  for (let person of ordered) {
    let matches =
      person.name.toLowerCase().includes(query) ||
      person.phone.includes(query) ||
      localNumber(person.phone).includes(query) ||
      person.email.toLowerCase().includes(query);
    if (matches) list.append(createCard(person, contacts.indexOf(person)));
    if (person.favorite) addShortcut(favorites, person);
    if (person.emergency) addShortcut(emergency, person);
  }

  get("totalCount").textContent = contacts.length;
  get("contactsCount").textContent = contacts.length;
  get("favoriteCount").textContent = favorites.childElementCount;
  get("emergencyCount").textContent = emergency.childElementCount;
  if (!favorites.childElementCount)
    favorites.innerHTML = "<p>No favorites yet</p>";
  if (!emergency.childElementCount)
    emergency.innerHTML = "<p>No emergency contacts</p>";
  get("empty").hidden = list.childElementCount > 0;
  get("emptyText").textContent = query
    ? "Try a different name, phone, or email"
    : 'Click "Add Contact" to get started';
}

// Add and edit use the same form.
function openContact(index) {
  editing = index;
  form.reset();
  get("saveContact").disabled = false;
  for (let error of form.querySelectorAll("small")) error.textContent = "";
  for (let field of form.querySelectorAll("input"))
    field.removeAttribute("aria-invalid");
  get("modalTitle").textContent =
    index === -1 ? "Add New Contact" : "Edit Contact";
  setPhoto("");
  if (index !== -1) {
    let person = contacts[index];
    get("fullName").value = person.name;
    get("phoneNumber").value = person.phone;
    get("emailAddress").value = person.email;
    get("address").value = person.address;
    get("group").value = person.group;
    get("notes").value = person.notes;
    get("isFavorite").checked = person.favorite;
    get("isEmergency").checked = person.emergency;
    setPhoto(person.photo);
  }
  modal.showModal();
  modal.scrollTop = 0;
}

function localNumber(phone) {
  return phone.replace(/[\s-]/g, "").replace(/^(\+20|0020)/, "0");
}

function validate(field) {
  let value = field.value.trim();
  let error = "";
  if (field.id === "fullName" && !/^[\p{L}\p{M} ]{2,50}$/u.test(value)) {
    error = "Name should contain only letters and spaces (2-50 characters)";
  }
  if (field.id === "phoneNumber") {
    let number = localNumber(value);
    if (!/^01[0125]\d{8}$/.test(number)) {
      error = "Please enter a valid Egyptian phone number";
    } else {
      for (let i = 0; i < contacts.length; i++) {
        if (i !== editing && localNumber(contacts[i].phone) === number) {
          error = "This phone number is already saved.";
        }
      }
    }
  }
  if (
    field.id === "emailAddress" &&
    value &&
    (!field.validity.valid || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))
  ) {
    error = "Please enter a valid email address";
  }
  field.nextElementSibling.textContent = error;
  field.setAttribute("aria-invalid", error !== "");
  return error === "";
}

const fields = [get("fullName"), get("phoneNumber"), get("emailAddress")];
for (let field of fields) {
  field.oninput = function () {
    validate(field);
  };
}

form.onsubmit = function (event) {
  event.preventDefault();
  for (let field of fields) {
    if (!validate(field)) {
      field.focus();
      return;
    }
  }

  let person = {
    name: get("fullName").value.trim().replace(/ +/g, " "),
    phone: get("phoneNumber").value.replace(/[\s-]/g, ""),
    email: get("emailAddress").value.trim(),
    address: get("address").value.trim(),
    group: get("group").value,
    notes: get("notes").value.trim(),
    favorite: get("isFavorite").checked,
    emergency: get("isEmergency").checked,
    photo: photo,
  };

  let updated = contacts.slice();
  if (editing === -1) updated.push(person);
  else updated[editing] = person;
  if (!saveChanges(updated)) return;
  modal.close();
  if (search.value) {
    search.value = "";
    displayContacts();
  }
  if (editing === -1) success("Added!", "Contact has been added successfully.");
  else success("Updated!", "Contact has been updated successfully.");
};

function toggleFlag(index, flag) {
  let updated = contacts.slice();
  let person = Object.assign({}, contacts[index]);
  person[flag] = !person[flag];
  updated[index] = person;
  if (saveChanges(updated)) lastActivity = person.name + " was updated.";
}

function deleteContact(index) {
  Swal.fire({
    icon: "warning",
    title: "Delete Contact?",
    text:
      "Are you sure you want to delete " +
      contacts[index].name +
      "? This action cannot be undone.",
    showCancelButton: true,
    confirmButtonText: "Yes, delete it!",
    confirmButtonColor: "#ef4444",
    cancelButtonColor: "#6b7280",
  }).then(function (result) {
    if (result.isConfirmed) {
      let updated = contacts.slice();
      updated.splice(index, 1);
      if (saveChanges(updated))
        success("Deleted!", "Contact has been deleted.");
    }
  });
}

// Resize photos before storing them in this browser.
function setPhoto(source) {
  photo = source;
  get("photoError").textContent = "";
  get("removePhoto").hidden = !photo;
  get("preview").innerHTML = '<i class="fa-user"></i>';
  if (photo) showAvatar(get("preview"), { photo: photo });
}

get("photoInput").onchange = function () {
  let file = this.files[0];
  if (!file) return;
  let image = new Image();
  let input = this;
  get("saveContact").disabled = true;
  image.onload = function () {
    URL.revokeObjectURL(image.src);
    if (file !== input.files[0]) return;
    let canvas = document.createElement("canvas");
    canvas.width = canvas.height = 200;
    let size = Math.min(image.width, image.height);
    let x = (image.width - size) / 2;
    let y = (image.height - size) / 2;
    canvas.getContext("2d").drawImage(image, x, y, size, size, 0, 0, 200, 200);
    setPhoto(canvas.toDataURL("image/jpeg", 0.85));
    get("saveContact").disabled = false;
  };
  image.onerror = function () {
    URL.revokeObjectURL(image.src);
    if (file !== input.files[0]) return;
    get("photoError").textContent = "Choose a valid image file.";
    get("saveContact").disabled = false;
  };
  image.src = URL.createObjectURL(file);
};

get("removePhoto").onclick = function () {
  get("photoInput").value = "";
  get("saveContact").disabled = false;
  setPhoto("");
};
get("addContactBtn").onclick = function () {
  openContact(-1);
};
search.oninput = displayContacts;
get("order").onchange = displayContacts;
displayContacts();
