// 全局数据
let students = {};
let scheduleResult = null;

// 编辑模式状态
let editMode = {
    available: false,
    schedule: false
};

// 排班配置（增强版）
let scheduleConfig = {
    minPeople: 1,              // 每店每时段最少人数
    maxPeople: 3,              // 每店每时段最多人数
    maxShiftsPerWeek: 12,      // 每人每周最多班次（防止过度排班）
    maxShiftsPerDay: 3,        // 每人每天最多班次（防止一天连着值班太多）
    minShopShiftsPerWeek: 0,   // 每店每周最少班次要求（确保每店有人值班）
    maxConsecutiveDays: 3,     // 最多连续值班天数
    includeWeekend: true,      // 是否包含周末
    strictGradeMatch: true,    // 是否严格匹配年级比例
    gradeWeights: {            // 年级权重
        '大一': 0.3,
        '大二': 0.4,
        '大三': 0.2,
        '大四': 0.1
    },
    evaluationWeights: {       // 评估权重
        coverage: 100,
        workloadBalance: 50,
        gradeMatch: 40,
        avoidCrossShop: 30,
        peopleBalance: 30,
        avoidConsecutive: 20
    },
    algorithmParams: {         // 算法参数
        maxIterations: 2000,   // 最大迭代次数
        coolingRate: 0.99,     // 降温速率
        earlyStopIterations: 300 // 提前终止（无改进的迭代次数）
    }
};

// 显示消息
function showMessage(message, type = 'info') {
    const icon = type === 'error' ? '❌' : type === 'success' ? '✅' : 'ℹ️';
    alert(`${icon} ${message}`);
}

// 确认对话框
function confirmAction(message, callback) {
    if (confirm(message)) {
        callback();
    }
}

// 获取星期标签
function getDayLabel(day) {
    const labels = {
        mon: '周一',
        tue: '周二',
        wed: '周三',
        thu: '周四',
        fri: '周五'
    };
    return labels[day] || day;
}

// 切换标签页
function switchTab(tabName) {
    // 更新按钮状态
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.remove('active');
        if (btn.dataset.tab === tabName) {
            btn.classList.add('active');
        }
    });

    // 更新内容显示
    document.querySelectorAll('.tab-pane').forEach(pane => {
        pane.classList.remove('active');
    });
    document.getElementById(`tab-${tabName}`).classList.add('active');

    // 如果切换到空课表标签页，检查数据状态
    if (tabName === 'available') {
        const totalStudentsCount = Object.keys(students).length;
        const availableEmpty = document.getElementById('availableEmpty');
        const availableTable = document.getElementById('availableTable');
        
        if (totalStudentsCount === 0) {
            availableEmpty.style.display = 'block';
            availableTable.style.display = 'none';
        } else {
            availableEmpty.style.display = 'none';
            availableTable.style.display = 'block';
        }
    }
}

// 更新统计信息
function updateStats() {
    const totalStudentsCount = Object.keys(students).length;
    document.getElementById('totalStudents').textContent = totalStudentsCount;

    if (scheduleResult) {
        document.getElementById('totalShiftsA').textContent = scheduleResult.statistics.totalShiftsA;
        document.getElementById('totalShiftsB').textContent = scheduleResult.statistics.totalShiftsB;
        document.getElementById('coverageRate').textContent = (scheduleResult.statistics.coverageRate * 100).toFixed(2) + '%';
        document.getElementById('unfulfilledSlots').textContent = scheduleResult.statistics.unfulfilledSlots.length;
    } else {
        document.getElementById('totalShiftsA').textContent = '0';
        document.getElementById('totalShiftsB').textContent = '0';
        document.getElementById('coverageRate').textContent = '0%';
        document.getElementById('unfulfilledSlots').textContent = '0';
    }
}

// 更新学生列表
function updateStudentList() {
    const studentCount = Object.keys(students).length;
    const studentsEmpty = document.getElementById('studentsEmpty');
    const studentsTable = document.getElementById('studentsTable');
    const studentsTableBody = document.getElementById('studentsTableBody');

    if (studentCount === 0) {
        studentsEmpty.style.display = 'block';
        studentsTable.style.display = 'none';
        return;
    }

    studentsEmpty.style.display = 'none';
    studentsTable.style.display = 'block';

    studentsTableBody.innerHTML = '';
    Object.values(students).forEach((student, index) => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${index + 1}</td>
            <td>${student.student.name}</td>
            <td>${student.student.grade}</td>
            <td>${Object.values(student.freeTimeSlots).filter(s => s.available).length}</td>
            <td>
                <button class="btn btn-info btn-sm" onclick="viewStudentDetail('${student.student.name}')">查看详情</button>
                <button class="btn btn-warning btn-sm" onclick="editStudent('${student.student.name}')">编辑</button>
                <button class="btn btn-danger btn-sm" onclick="deleteStudent('${student.student.name}')">删除</button>
            </td>
        `;
        studentsTableBody.appendChild(tr);
    });
}

// 查看学生空课详情
function viewStudentDetail(studentName) {
    const student = students[studentName];
    if (!student) return;

    // 设置标题
    document.getElementById('studentDetailTitle').textContent = `${student.student.name} (${student.student.grade}) - 空课详情`;

    // 周一到周五的时间段
    const weekdaySlots = [
        { id: 'day0_slot1', label: '早上', time: '08:30-09:45' },
        { id: 'day1_slot1', label: '早上', time: '08:30-09:45' },
        { id: 'day2_slot1', label: '早上', time: '08:30-09:45' },
        { id: 'day3_slot1', label: '早上', time: '08:30-09:45' },
        { id: 'day4_slot1', label: '早上', time: '08:30-09:45' },
        { id: 'day0_slot2', label: '第一大节', time: '09:45-11:35' },
        { id: 'day1_slot2', label: '第一大节', time: '09:45-11:35' },
        { id: 'day2_slot2', label: '第一大节', time: '09:45-11:35' },
        { id: 'day3_slot2', label: '第一大节', time: '09:45-11:35' },
        { id: 'day4_slot2', label: '第一大节', time: '09:45-11:35' },
        { id: 'day0_slot3', label: '午休', time: '11:35-13:10' },
        { id: 'day1_slot3', label: '午休', time: '11:35-13:10' },
        { id: 'day2_slot3', label: '午休', time: '11:35-13:10' },
        { id: 'day3_slot3', label: '午休', time: '11:35-13:10' },
        { id: 'day4_slot3', label: '午休', time: '11:35-13:10' },
        { id: 'day0_slot4', label: '第三大节', time: '13:10-14:55' },
        { id: 'day1_slot4', label: '第三大节', time: '13:10-14:55' },
        { id: 'day2_slot4', label: '第三大节', time: '13:10-14:55' },
        { id: 'day3_slot4', label: '第三大节', time: '13:10-14:55' },
        { id: 'day4_slot4', label: '第三大节', time: '13:10-14:55' },
        { id: 'day0_slot5', label: '第四大节', time: '14:55-16:45' },
        { id: 'day1_slot5', label: '第四大节', time: '14:55-16:45' },
        { id: 'day2_slot5', label: '第四大节', time: '14:55-16:45' },
        { id: 'day3_slot5', label: '第四大节', time: '14:55-16:45' },
        { id: 'day4_slot5', label: '第四大节', time: '14:55-16:45' },
        { id: 'day0_slot6', label: '晚修', time: '16:45-17:40' },
        { id: 'day1_slot6', label: '晚修', time: '16:45-17:40' },
        { id: 'day2_slot6', label: '晚修', time: '16:45-17:40' },
        { id: 'day3_slot6', label: '晚修', time: '16:45-17:40' },
        { id: 'day4_slot6', label: '晚修', time: '16:45-17:40' },
        { id: 'day0_slot7', label: '收底', time: '17:40-20:00' },
        { id: 'day1_slot7', label: '收底', time: '17:40-20:00' },
        { id: 'day2_slot7', label: '收底', time: '17:40-20:00' },
        { id: 'day3_slot7', label: '收底', time: '17:40-20:00' },
        { id: 'day4_slot7', label: '收底', time: '17:40-20:00' },
    ];

    // 周末的时间段
    const weekendSlots = [
        { id: 'day5_slot1', label: '第一节', time: '09:30-11:30' },
        { id: 'day6_slot1', label: '第一节', time: '09:30-11:30' },
        { id: 'day5_slot2', label: '第二节', time: '11:30-13:30' },
        { id: 'day6_slot2', label: '第二节', time: '11:30-13:30' },
        { id: 'day5_slot3', label: '第三节', time: '13:30-15:30' },
        { id: 'day6_slot3', label: '第三节', time: '13:30-15:30' },
        { id: 'day5_slot4', label: '第四节', time: '15:30-17:30' },
        { id: 'day6_slot4', label: '第四节', time: '15:30-17:30' },
        { id: 'day5_slot5', label: '第五节', time: '17:30-19:30' },
        { id: 'day6_slot5', label: '第五节', time: '17:30-19:30' },
        { id: 'day5_slot6', label: '收底', time: '19:30-21:00' },
        { id: 'day6_slot6', label: '收底', time: '19:30-21:00' },
    ];

    // 生成工作日表格
    const weekdayTableBody = document.getElementById('detailWeekdayTableBody');
    weekdayTableBody.innerHTML = '';
    
    for (let slotId = 1; slotId <= 7; slotId++) {
        const tr = document.createElement('tr');
        const slotInfo = weekdaySlots.find(s => s.id.endsWith(`_slot${slotId}`) && s.id.startsWith('day0_'));
        
        tr.innerHTML = `
            <td>${slotInfo ? slotInfo.label : ''}</td>
            <td>${slotInfo ? slotInfo.time : ''}</td>
            ${[0, 1, 2, 3, 4].map(day => {
                const currentSlotId = `day${day}_slot${slotId}`;
                const slotData = student.freeTimeSlots[currentSlotId];
                const isAvailable = slotData && slotData.available;
                return `<td><button class="slot-btn-detail ${isAvailable ? 'available' : 'unavailable'}">${isAvailable ? '√' : '×'}</button></td>`;
            }).join('')}
        `;
        weekdayTableBody.appendChild(tr);
    }

    // 生成周末表格
    const weekendTableBody = document.getElementById('detailWeekendTableBody');
    weekendTableBody.innerHTML = '';
    
    for (let slotId = 1; slotId <= 6; slotId++) {
        const tr = document.createElement('tr');
        const slotInfo = weekendSlots.find(s => s.id.endsWith(`_slot${slotId}`) && s.id.startsWith('day5_'));
        
        tr.innerHTML = `
            <td>${slotInfo ? slotInfo.label : ''}</td>
            <td>${slotInfo ? slotInfo.time : ''}</td>
            ${[5, 6].map(day => {
                const currentSlotId = `day${day}_slot${slotId}`;
                const slotData = student.freeTimeSlots[currentSlotId];
                const isAvailable = slotData && slotData.available;
                return `<td><button class="slot-btn-detail ${isAvailable ? 'available' : 'unavailable'}">${isAvailable ? '√' : '×'}</button></td>`;
            }).join('')}
        `;
        weekendTableBody.appendChild(tr);
    }

    // 显示弹窗
    document.getElementById('studentDetailModal').style.display = 'flex';
}

// 关闭学生详情弹窗
function closeStudentDetail() {
    document.getElementById('studentDetailModal').style.display = 'none';
}

// 导入学生文件
function handleFileUpload(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
        try {
            const data = JSON.parse(e.target.result);

            // 验证数据格式
            if (!data.student || !data.freeTimeSlots) {
                showMessage('数据格式错误', 'error');
                return;
            }

            const studentName = data.student.name;

            // 检测重复
            if (students[studentName]) {
                confirmAction(
                    `学生 ${studentName} 已存在，是否覆盖？`,
                    () => {
                        students[studentName] = data;
                        updateStudentList();
                        updateStats();
                        showMessage('数据已更新', 'success');
                    }
                );
            } else {
                students[studentName] = data;
                updateStudentList();
                updateStats();
                showMessage(`成功导入：${data.student.name}`, 'success');
            }
        } catch (error) {
            showMessage('导入失败：' + error.message, 'error');
        }
    };
    reader.readAsText(file);

    // 清空input
    event.target.value = '';
}

// 批量导入
function handleBatchImport(event) {
    const files = Array.from(event.target.files);
    if (files.length === 0) return;

    let successCount = 0;
    let failCount = 0;

    files.forEach((file, index) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const data = JSON.parse(e.target.result);

                if (data.student && data.freeTimeSlots) {
                    students[data.student.name] = data;
                    successCount++;
                } else {
                    failCount++;
                }

                // 最后一个文件处理完成后
                if (index === files.length - 1) {
                    updateStudentList();
                    updateStats();
                    showMessage(`批量导入完成：成功 ${successCount} 个，失败 ${failCount} 个`, 'success');
                }
            } catch (error) {
                failCount++;
                if (index === files.length - 1) {
                    updateStudentList();
                    updateStats();
                    showMessage(`批量导入完成：成功 ${successCount} 个，失败 ${failCount} 个`, 'success');
                }
            }
        };
        reader.readAsText(file);
    });

    // 清空input
    event.target.value = '';
}

// 删除学生
function deleteStudent(studentName) {
    confirmAction(
        `确定要删除学生 ${studentName} 吗？`,
        () => {
            delete students[studentName];
            updateStudentList();
            updateStats();
            showMessage('学生已删除', 'success');
        }
    );
}

// 编辑学生信息
function editStudent(studentName) {
    const student = students[studentName];
    if (!student) return;

    // 设置原始姓名
    document.getElementById('editStudentOriginalName').value = studentName;
    document.getElementById('editStudentName').value = student.student.name;
    document.getElementById('editStudentGrade').value = student.student.grade;

    // 显示弹窗
    document.getElementById('editStudentModal').style.display = 'flex';
}

// 保存编辑的学生信息
function saveEditStudent() {
    const originalName = document.getElementById('editStudentOriginalName').value;
    const newName = document.getElementById('editStudentName').value.trim();
    const newGrade = document.getElementById('editStudentGrade').value;

    if (!newName) {
        showMessage('姓名不能为空', 'error');
        return;
    }

    if (newName !== originalName && students[newName]) {
        showMessage('该姓名已存在，请使用其他姓名', 'error');
        return;
    }

    const student = students[originalName];
    if (!student) return;

    // 如果姓名改变，需要重新添加到students对象
    if (newName !== originalName) {
        delete students[originalName];
        student.student.name = newName;
        students[newName] = student;
    } else {
        student.student.grade = newGrade;
    }

    // 如果姓名改变了，更新排班结果中的人员名称
    if (newName !== originalName && scheduleResult) {
        // 更新A区排班
        for (const slotId in scheduleResult.scheduleA) {
            const slotData = scheduleResult.scheduleA[slotId];
            if (slotData.assigned) {
                const index = slotData.assigned.indexOf(originalName);
                if (index !== -1) {
                    slotData.assigned[index] = newName;
                }
            }
        }
        // 更新B区排班
        for (const slotId in scheduleResult.scheduleB) {
            const slotData = scheduleResult.scheduleB[slotId];
            if (slotData.assigned) {
                const index = slotData.assigned.indexOf(originalName);
                if (index !== -1) {
                    slotData.assigned[index] = newName;
                }
            }
        }
        // 更新统计信息
        if (scheduleResult.statistics.studentStats) {
            if (scheduleResult.statistics.studentStats[originalName]) {
                scheduleResult.statistics.studentStats[newName] = scheduleResult.statistics.studentStats[originalName];
                delete scheduleResult.statistics.studentStats[originalName];
            }
        }
        // 更新排班结果显示
        updateScheduleResult();
    }

    updateStudentList();
    updateStats();
    closeEditStudent();
    showMessage('学生信息已更新', 'success');
}

// 关闭编辑学生弹窗
function closeEditStudent() {
    document.getElementById('editStudentModal').style.display = 'none';
}

// ========== 编辑模式切换 ==========

// 切换编辑模式
function toggleEditMode(type) {
    editMode[type] = !editMode[type];
    const btnId = type === 'available' ? 'btnToggleAvailableEdit' : 'btnToggleScheduleEdit';
    const btn = document.getElementById(btnId);
    
    if (editMode[type]) {
        btn.textContent = '退出编辑模式';
        btn.classList.remove('btn-warning');
        btn.classList.add('btn-danger');
    } else {
        btn.textContent = '进入编辑模式';
        btn.classList.remove('btn-danger');
        btn.classList.add('btn-warning');
    }

    // 重新渲染显示
    if (type === 'schedule' && scheduleResult) {
        renderShopSchedule('A', scheduleResult.scheduleA);
        renderShopSchedule('B', scheduleResult.scheduleB);
    } else if (type === 'available') {
        generateAvailableTable();
    }
}

// ========== 排班结果人员管理 ==========

// 打开排班时段人员管理弹窗
function openSlotPersonModal(shop, slotId) {
    document.getElementById('slotPersonModalShop').value = shop;
    document.getElementById('slotPersonModalSlotId').value = slotId;
    document.getElementById('slotPersonModalTitle').textContent = `管理${shop === 'A' ? 'A区' : 'B区'}时段人员`;

    const schedule = shop === 'A' ? scheduleResult.scheduleA : scheduleResult.scheduleB;
    const slotData = schedule[slotId];
    const currentList = document.getElementById('slotPersonModalCurrentList');
    const studentSelect = document.getElementById('slotPersonModalStudentSelect');

    // 显示当前人员
    currentList.innerHTML = '';
    if (slotData && slotData.assigned && slotData.assigned.length > 0) {
        slotData.assigned.forEach(studentId => {
            const student = students[studentId];
            const item = document.createElement('div');
            item.className = 'person-item';
            item.innerHTML = `
                ${student.student.name} (${student.student.grade})
                <button class="person-delete-btn" onclick="removePersonFromSlot('${shop}', '${slotId}', '${studentId}')">删除</button>
            `;
            currentList.appendChild(item);
        });
    } else {
        currentList.innerHTML = '<div class="unassigned">暂无人员</div>';
    }

    // 填充可选学生列表
    studentSelect.innerHTML = '';
    Object.values(students).forEach(student => {
        const option = document.createElement('option');
        option.value = student.student.name;
        option.textContent = `${student.student.name} (${student.student.grade})`;
        studentSelect.appendChild(option);
    });

    // 显示弹窗
    document.getElementById('slotPersonModal').style.display = 'flex';
}

// 添加人员到排班时段
function addPersonToSlot() {
    const shop = document.getElementById('slotPersonModalShop').value;
    const slotId = document.getElementById('slotPersonModalSlotId').value;
    const studentName = document.getElementById('slotPersonModalStudentSelect').value;

    // 如果是空课表模式
    if (shop === 'available') {
        addPersonToAvailable();
        return;
    }

    const schedule = shop === 'A' ? scheduleResult.scheduleA : scheduleResult.scheduleB;
    const slotData = schedule[slotId];

    if (!slotData) return;

    // 检查是否已存在
    if (slotData.assigned && slotData.assigned.includes(studentName)) {
        showMessage('该人员已在时段中', 'warning');
        return;
    }

    // 检查人数限制
    if (slotData.assigned && slotData.assigned.length >= scheduleConfig.maxPeople) {
        showMessage(`该时段最多${scheduleConfig.maxPeople}人`, 'warning');
        return;
    }

    // 添加人员
    if (!slotData.assigned) {
        slotData.assigned = [];
    }
    slotData.assigned.push(studentName);

    // 刷新显示
    renderShopSchedule(shop, schedule);
    updateStats();
    openSlotPersonModal(shop, slotId); // 刷新弹窗
    showMessage('添加成功', 'success');
}

// 从排班时段移除人员
function removePersonFromSlot(shop, slotId, studentId) {
    const schedule = shop === 'A' ? scheduleResult.scheduleA : scheduleResult.scheduleB;
    const slotData = schedule[slotId];

    if (!slotData || !slotData.assigned) return;

    const index = slotData.assigned.indexOf(studentId);
    if (index !== -1) {
        slotData.assigned.splice(index, 1);
        renderShopSchedule(shop, schedule);
        updateStats();
        
        // 如果弹窗是打开的，刷新弹窗
        if (document.getElementById('slotPersonModal').style.display === 'flex') {
            openSlotPersonModal(shop, slotId);
        }
        showMessage('已移除', 'success');
    }
}

// 关闭人员管理弹窗
function closeSlotPersonModal() {
    document.getElementById('slotPersonModal').style.display = 'none';
}

// ========== 空课表人员管理 ==========

// 打开空课表时段人员管理弹窗
function openAvailablePersonModal(dayNum, slotId) {
    const slotKey = `day${dayNum}_slot${slotId}`;
    document.getElementById('slotPersonModalShop').value = 'available';
    document.getElementById('slotPersonModalSlotId').value = slotKey;
    document.getElementById('slotPersonModalTitle').textContent = '管理空课时段人员';

    const currentList = document.getElementById('slotPersonModalCurrentList');
    const studentSelect = document.getElementById('slotPersonModalStudentSelect');

    // 显示当前可用人员
    currentList.innerHTML = '';
    let availableStudents = [];
    Object.values(students).forEach(student => {
        if (student.freeTimeSlots[slotKey] && student.freeTimeSlots[slotKey].available) {
            availableStudents.push(student);
        }
    });

    if (availableStudents.length > 0) {
        availableStudents.forEach(student => {
            const item = document.createElement('div');
            item.className = 'person-item';
            item.innerHTML = `
                ${student.student.name} (${student.student.grade})
                <button class="person-delete-btn" onclick="removePersonFromAvailable('${dayNum}', '${slotId}', '${student.student.name}')">删除</button>
            `;
            currentList.appendChild(item);
        });
    } else {
        currentList.innerHTML = '<div class="unassigned">暂无可用人员</div>';
    }

    // 填充可选学生列表（显示不可用的学生）
    studentSelect.innerHTML = '';
    Object.values(students).forEach(student => {
        const isAvailable = student.freeTimeSlots[slotKey] && student.freeTimeSlots[slotKey].available;
        const option = document.createElement('option');
        option.value = student.student.name;
        option.textContent = `${student.student.name} (${student.student.grade})${isAvailable ? ' [已添加]' : ''}`;
        option.disabled = isAvailable;
        studentSelect.appendChild(option);
    });

    // 显示弹窗
    document.getElementById('slotPersonModal').style.display = 'flex';
}

// 添加人员到空课表时段
function addPersonToAvailable() {
    const slotKey = document.getElementById('slotPersonModalSlotId').value;
    const studentName = document.getElementById('slotPersonModalStudentSelect').value;
    const student = students[studentName];

    if (!student) return;

    // 设置该时段为可用
    if (!student.freeTimeSlots[slotKey]) {
        student.freeTimeSlots[slotKey] = { available: false, priority: 1 };
    }
    student.freeTimeSlots[slotKey].available = true;

    // 刷新显示
    generateAvailableTable();
    updateStudentList();
    
    // 刷新弹窗
    const dayNum = slotKey.replace('day', '').split('_')[0];
    const slotId = slotKey.split('_')[1].replace('slot', '');
    openAvailablePersonModal(dayNum, slotId);
    
    showMessage('添加成功', 'success');
}

// 从空课表时段移除人员
function removePersonFromAvailable(dayNum, slotId, studentName) {
    const slotKey = `day${dayNum}_slot${slotId}`;
    const student = students[studentName];

    if (!student || !student.freeTimeSlots[slotKey]) return;

    // 设置该时段为不可用
    student.freeTimeSlots[slotKey].available = false;

    // 刷新显示
    generateAvailableTable();
    updateStudentList();
    
    // 如果弹窗是打开的，刷新弹窗
    if (document.getElementById('slotPersonModal').style.display === 'flex') {
        openAvailablePersonModal(dayNum, slotId);
    }
    
    showMessage('已移除', 'success');
}

// 生成排班
async function generateSchedule() {
    const totalStudentsCount = Object.keys(students).length;

    if (totalStudentsCount === 0) {
        showMessage('请先导入学生数据', 'error');
        return;
    }

    try {
        // 显示进度
        const progressDiv = document.getElementById('schedulingProgress');
        const progressFill = document.getElementById('progressFill');
        const progressStep = document.getElementById('progressStep');
        const progressPercent = document.getElementById('progressPercent');
        const progressLog = document.getElementById('progressLog');
        
        progressDiv.style.display = 'block';
        progressFill.style.width = '0%';
        progressLog.innerHTML = '初始化中...';

        // 创建排班引擎
        const engine = new ScheduleEngine(students, scheduleConfig);

        // 生成排班（带进度回调）
        scheduleResult = await engine.generateSchedule((step, percent) => {
            progressStep.textContent = step;
            progressPercent.textContent = percent + '%';
            progressFill.style.width = percent + '%';
            progressLog.innerHTML += `<div>${step} (${percent}%)</div>`;
            progressLog.scrollTop = progressLog.scrollHeight;
        });

        // 隐藏进度
        progressDiv.style.display = 'none';

        // 更新UI
        updateStats();
        updateScheduleResult();

        // 启用导出按钮
        document.getElementById('btnExportCsv').disabled = false;
        document.getElementById('btnExportJson').disabled = false;
        document.getElementById('btnExportPng').disabled = false;
        document.getElementById('btnExportShopAPng').disabled = false;
        document.getElementById('btnExportShopBPng').disabled = false;
        document.getElementById('btnToggleScheduleEdit').disabled = false;

        showMessage('排班生成成功！', 'success');
        switchTab('result');
    } catch (error) {
        document.getElementById('schedulingProgress').style.display = 'none';
        showMessage('排班生成失败：' + error.message, 'error');
    }
}

// 更新排班结果
function updateScheduleResult() {
    if (!scheduleResult) {
        document.getElementById('resultEmpty').style.display = 'block';
        document.getElementById('resultTable').style.display = 'none';
        return;
    }

    document.getElementById('resultEmpty').style.display = 'none';
    document.getElementById('resultTable').style.display = 'block';

    // 为A区和B区分别创建课表
    this.renderShopSchedule('A', scheduleResult.scheduleA);
    this.renderShopSchedule('B', scheduleResult.scheduleB);
}

// 渲染单个店铺的排班
function renderShopSchedule(shop, schedule) {
    const resultTableBody = document.getElementById(`resultTableBody${shop}`);
    resultTableBody.innerHTML = '';

    // 按天组织数据
    const scheduleByDay = {
        'mon': { label: '周一', slots: [] },
        'tue': { label: '周二', slots: [] },
        'wed': { label: '周三', slots: [] },
        'thu': { label: '周四', slots: [] },
        'fri': { label: '周五', slots: [] },
        'sat': { label: '周六', slots: [] },
        'sun': { label: '周日', slots: [] }
    };

    // 收集数据
    for (const slotId in schedule) {
        const slotData = schedule[slotId];

        if (!slotData.slot || !slotData.assigned) {
            continue;
        }

        if (scheduleByDay[slotData.slot.day]) {
            scheduleByDay[slotData.slot.day].slots.push({
                ...slotData.slot,
                assigned: slotData.assigned,
                slotId: slotId  // 保存原始slotId
            });
        }
    }

    // 生成课表
    const scheduleGrid = document.createElement('div');
    scheduleGrid.className = 'schedule-grid';

    for (const day in scheduleByDay) {
        const dayData = scheduleByDay[day];

        // 创建每日列
        const dayColumn = document.createElement('div');
        dayColumn.className = 'day-column';

        // 添加标题
        const dayHeader = document.createElement('div');
        dayHeader.className = 'day-header';
        dayHeader.textContent = dayData.label;
        dayColumn.appendChild(dayHeader);

        // 如果该天有排班数据，显示时段卡片
        if (dayData.slots.length > 0) {
            // 周末需要向下偏移一个时段（对齐工作日的第一大节）
            if (day === 'sat' || day === 'sun') {
                const spacer = document.createElement('div');
                spacer.className = 'weekend-spacer';
                dayColumn.appendChild(spacer);
            }

            dayData.slots.forEach(slot => {
                const slotCard = document.createElement('div');
                slotCard.className = 'slot-card';

                // 根据人数设置样式
                const assignedCount = slot.assigned.length;
                if (assignedCount === 0) {
                    slotCard.classList.add('empty');
                } else if (assignedCount < 2) {
                    slotCard.classList.add('warning');
                } else {
                    slotCard.classList.add('success');
                }

                // 生成人员HTML
                let namesHtml = '';
                if (assignedCount === 0) {
                    namesHtml = '<div class="unassigned">未分配</div>';
                } else {
                    namesHtml = slot.assigned.map(studentId => {
                        const student = students[studentId];
                        const deleteBtn = editMode.schedule 
                            ? `<button class="person-delete-btn" onclick="removePersonFromSlot('${shop}', '${slot.slotId}', '${studentId}')" title="移除">×</button>` 
                            : '';
                        return `
                            <div class="person">
                                ${student.student.name}
                                ${deleteBtn}
                            </div>
                        `;
                    }).join('');
                }

                const manageBtn = editMode.schedule 
                    ? `<button class="slot-manage-btn" onclick="openSlotPersonModal('${shop}', '${slot.slotId}')">管理</button>` 
                    : '';

                slotCard.innerHTML = `
                    <div class="slot-time">${slot.startTime}-${slot.endTime}</div>
                    <div class="slot-label">${slot.label}</div>
                    <div class="slot-people">${namesHtml}</div>
                    <div class="slot-footer">
                        <div class="slot-count">${assignedCount}人</div>
                        ${manageBtn}
                    </div>
                `;

                dayColumn.appendChild(slotCard);
            });
        } else {
            // 如果该天没有排班数据，显示占位信息
            const emptyMessage = document.createElement('div');
            emptyMessage.className = 'slot-card empty';
            emptyMessage.innerHTML = '<div class="unassigned">暂无排班</div>';
            dayColumn.appendChild(emptyMessage);
        }

        scheduleGrid.appendChild(dayColumn);
    }

    resultTableBody.appendChild(scheduleGrid);
}

// 生成空课表
function generateAvailableTable() {
    const totalStudentsCount = Object.keys(students).length;

    if (totalStudentsCount === 0) {
        showMessage('请先导入学生数据', 'error');
        return;
    }

    document.getElementById('availableEmpty').style.display = 'none';
    document.getElementById('availableTable').style.display = 'block';
    document.getElementById('btnExportAvailable').disabled = false;
    document.getElementById('btnExportAvailablePng').disabled = false;
    document.getElementById('btnToggleAvailableEdit').disabled = false;

    const availableTableBody = document.getElementById('availableTableBody');
    availableTableBody.innerHTML = '';

    // 创建单个表格区域，周六日在左边
    const tableContainer = document.createElement('div');
    tableContainer.className = 'available-table-container';

    // 定义所有时间段和星期
    const weekdaySlots = [
        { id: 1, label: '早上', time: '08:30-09:45' },
        { id: 2, label: '第一大节', time: '09:45-11:35' },
        { id: 3, label: '午休', time: '11:35-13:10' },
        { id: 4, label: '第三大节', time: '13:10-14:55' },
        { id: 5, label: '第四大节', time: '14:55-16:45' },
        { id: 6, label: '晚修', time: '16:45-17:40' },
        { id: 7, label: '收底', time: '17:40-20:00' }
    ];

    const weekendSlots = [
        { id: 1, label: '第一节', time: '09:30-11:30' },
        { id: 2, label: '第二节', time: '11:30-13:30' },
        { id: 3, label: '第三节', time: '13:30-15:30' },
        { id: 4, label: '第四节', time: '15:30-17:30' },
        { id: 5, label: '第五节', time: '17:30-19:30' },
        { id: 6, label: '收底', time: '19:30-21:00' }
    ];

    const days = [
        { id: 'mon', label: '周一', type: 'weekday', slotIndex: 0 },
        { id: 'tue', label: '周二', type: 'weekday', slotIndex: 1 },
        { id: 'wed', label: '周三', type: 'weekday', slotIndex: 2 },
        { id: 'thu', label: '周四', type: 'weekday', slotIndex: 3 },
        { id: 'fri', label: '周五', type: 'weekday', slotIndex: 4 },
        { id: 'sat', label: '周六', type: 'weekend', slotIndex: 0 },
        { id: 'sun', label: '周日', type: 'weekend', slotIndex: 1 }
    ];

    // 创建网格
    const grid = document.createElement('div');
    grid.className = 'schedule-grid';

    // 为每天创建列
    days.forEach((day, dayIndex) => {
        const dayColumn = document.createElement('div');
        dayColumn.className = 'day-column';

        const dayHeader = document.createElement('div');
        dayHeader.className = 'day-header';
        dayHeader.textContent = day.label;
        dayColumn.appendChild(dayHeader);

        // 周末需要添加间隔
        if (day.type === 'weekend') {
            const spacer = document.createElement('div');
            spacer.className = 'weekend-spacer-available';
            dayColumn.appendChild(spacer);
        }

        // 根据日期类型选择时段
        const slots = day.type === 'weekend' ? weekendSlots : weekdaySlots;

        slots.forEach(slot => {
            const slotCard = document.createElement('div');
            slotCard.className = 'slot-card available-card-large';
            
            // 获取该时段可用的学生
            const availableStudents = [];
            // 工作日: mon=0, tue=1, wed=2, thu=3, fri=4
            // 周末: sat=5, sun=6
            let dayNum;
            if (day.type === 'weekend') {
                dayNum = 5 + (dayIndex - 5); // sat=5, sun=6
            } else {
                dayNum = dayIndex; // mon=0, tue=1, wed=2, thu=3, fri=4
            }
            
            Object.values(students).forEach(student => {
                const slotId = `day${dayNum}_slot${slot.id}`;
                if (student.freeTimeSlots[slotId] && student.freeTimeSlots[slotId].available) {
                    availableStudents.push(student.student.name);
                }
            });

            // 生成人员列表
            let peopleHtml = '';
            if (availableStudents.length > 0) {
                availableStudents.forEach(name => {
                    const deleteBtn = editMode.available 
                        ? `<button class="person-delete-btn" onclick="removePersonFromAvailable('${dayNum}', '${slot.id}', '${name}')" title="移除">×</button>` 
                        : '';
                    peopleHtml += `
                        <div class="person-item">
                            ${name}
                            ${deleteBtn}
                        </div>
                    `;
                });
            } else {
                peopleHtml = '<div class="unassigned">无可用人员</div>';
            }

            const manageBtn = editMode.available 
                ? `<button class="slot-manage-btn" onclick="openAvailablePersonModal('${dayNum}', '${slot.id}')">管理</button>` 
                : '';

            slotCard.innerHTML = `
                <div class="slot-time">${slot.time}</div>
                <div class="slot-label">${slot.label}</div>
                <div class="slot-people-list">
                    ${peopleHtml}
                </div>
                <div class="slot-footer">
                    <div class="slot-count">${availableStudents.length}人</div>
                    ${manageBtn}
                </div>
            `;

            dayColumn.appendChild(slotCard);
        });

        grid.appendChild(dayColumn);
    });

    tableContainer.appendChild(grid);
    availableTableBody.appendChild(tableContainer);
}

// ========== Excel 样式辅助函数 ==========

// 辅助函数：创建单元格样式
function createStyle(fill, font, alignment, border) {
    return { fill, font, alignment, border };
}

// 辅助函数：应用样式到单元格
function applyCellStyle(ws, ref, style) {
    if (!ws[ref]) ws[ref] = {};
    if (style.fill) ws[ref].s = ws[ref].s || {};
    if (style.fill) ws[ref].s.fill = style.fill;
    if (style.font) ws[ref].s = ws[ref].s || {};
    if (style.font) ws[ref].s.font = style.font;
    if (style.alignment) ws[ref].s = ws[ref].s || {};
    if (style.alignment) ws[ref].s.alignment = style.alignment;
    if (style.border) ws[ref].s = ws[ref].s || {};
    if (style.border) ws[ref].s.border = style.border;
}

// 辅助函数：应用边框到范围
function applyBorderToRange(ws, startRow, endRow, startCol, endCol, borderColor = '000000') {
    for (let r = startRow; r <= endRow; r++) {
        for (let c = startCol; c <= endCol; c++) {
            const ref = XLSX.utils.encode_cell({ r, c });
            if (!ws[ref]) ws[ref] = {};
            ws[ref].s = ws[ref].s || {};
            ws[ref].s.border = {
                top: { style: 'thin', color: { auto: 0 } },
                bottom: { style: 'thin', color: { auto: 0 } },
                left: { style: 'thin', color: { auto: 0 } },
                right: { style: 'thin', color: { auto: 0 } }
            };
        }
    }
}

// 导出空课表为Excel（美化版）
function exportAvailableToExcel() {
    try {
        const studentCount = Object.keys(students).length;
        
        if (studentCount === 0) {
            showMessage('没有数据可导出', 'error');
            return;
        }

        // 创建工作簿
        const wb = XLSX.utils.book_new();

        // 周末时间段
        const weekendSlots = [
            { id: 1, label: '第一节', time: '09:30-11:30' },
            { id: 2, label: '第二节', time: '11:30-13:30' },
            { id: 3, label: '第三节', time: '13:30-15:30' },
            { id: 4, label: '第四节', time: '15:30-17:30' },
            { id: 5, label: '第五节', time: '17:30-19:30' },
            { id: 6, label: '收底', time: '19:30-21:00' }
        ];

        // 工作日时间段
        const weekdaySlots = [
            { id: 1, label: '早上', time: '08:30-09:45' },
            { id: 2, label: '第一大节', time: '09:45-11:35' },
            { id: 3, label: '午休', time: '11:35-13:10' },
            { id: 4, label: '第三大节', time: '13:10-14:55' },
            { id: 5, label: '第四大节', time: '14:55-16:45' },
            { id: 6, label: '晚修', time: '16:45-17:40' },
            { id: 7, label: '收底', time: '17:40-20:00' }
        ];

        // ========== 周末空课表 ==========
        const weekendData = [];
        weekendData.push(['📅 周末空课表', '', '', '', '']);
        weekendData.push(['导出时间：' + new Date().toLocaleString('zh-CN'), '', '', '', '']);
        weekendData.push(['']);
        weekendData.push(['时段', '时间', '周六', '周日', '人数']);

        weekendSlots.forEach(slot => {
            const row = [slot.label, slot.time];
            let totalPeople = 0;
            for (let day = 0; day < 2; day++) {
                const availableStudents = [];
                Object.values(students).forEach(student => {
                    const slotId = `day${day + 5}_slot${slot.id}`;
                    if (student.freeTimeSlots[slotId] && student.freeTimeSlots[slotId].available) {
                        availableStudents.push(`${student.student.name}(${student.student.grade})`);
                    }
                });
                row.push(availableStudents.join('\n'));
                totalPeople += availableStudents.length;
            }
            row.push(totalPeople);
            weekendData.push(row);
        });

        const wsWeekend = XLSX.utils.aoa_to_sheet(weekendData);
        
        // 设置列宽
        wsWeekend['!cols'] = [
            { wch: 14 }, { wch: 16 }, { wch: 35 }, { wch: 35 }, { wch: 10 }
        ];

        // 设置行高
        wsWeekend['!rows'] = [];
        for (let i = 0; i < weekendData.length; i++) {
            if (i < 2) {
                wsWeekend['!rows'].push({ hpt: 25 });
            } else if (i === 3) {
                wsWeekend['!rows'].push({ hpt: 35 });
            } else {
                wsWeekend['!rows'].push({ hpt: 90 });
            }
        }

        // 应用标题样式
        const weekendTitleStyle = createStyle(
            { fgColor: { rgb: '70AD47' }, patternType: 'solid' },
            { sz: 16, bold: true, color: { rgb: 'FFFFFF' } },
            { horizontal: 'center', vertical: 'center' },
            null
        );
        applyCellStyle(wsWeekend, 'A1', weekendTitleStyle);
        wsWeekend['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 4 } }];

        // 应用导出时间样式
        const timeStyle = createStyle(
            null,
            { sz: 10, color: { rgb: '666666' } },
            { horizontal: 'center', vertical: 'center' },
            null
        );
        applyCellStyle(wsWeekend, 'A2', timeStyle);
        wsWeekend['!merges'].push({ s: { r: 1, c: 0 }, e: { r: 1, c: 4 } });

        // 应用表头样式
        const weekendHeaderStyle = createStyle(
            { fgColor: { rgb: '5B9BD5' }, patternType: 'solid' },
            { sz: 12, bold: true, color: { rgb: 'FFFFFF' } },
            { horizontal: 'center', vertical: 'center', wrapText: true },
            { top: { style: 'thin', color: { auto: 0 } },
              bottom: { style: 'thin', color: { auto: 0 } },
              left: { style: 'thin', color: { auto: 0 } },
              right: { style: 'thin', color: { auto: 0 } } }
        );
        for (let c = 0; c <= 4; c++) {
            const ref = XLSX.utils.encode_cell({ r: 3, c });
            applyCellStyle(wsWeekend, ref, weekendHeaderStyle);
        }

        // 应用数据行样式
        for (let r = 4; r < weekendData.length; r++) {
            const rowStyle = createStyle(
                { fgColor: { rgb: r % 2 === 0 ? 'FFFFFF' : 'F2F2F2' }, patternType: 'solid' },
                { sz: 11 },
                { horizontal: 'left', vertical: 'top', wrapText: true },
                { top: { style: 'thin', color: { auto: 0 } },
                  bottom: { style: 'thin', color: { auto: 0 } },
                  left: { style: 'thin', color: { auto: 0 } },
                  right: { style: 'thin', color: { auto: 0 } } }
            );
            for (let c = 0; c <= 4; c++) {
                const ref = XLSX.utils.encode_cell({ r, c });
                if (weekendData[r][c]) {
                    applyCellStyle(wsWeekend, ref, rowStyle);
                }
            }
        }

        // 应用边框
        applyBorderToRange(wsWeekend, 3, weekendData.length - 1, 0, 4);

        XLSX.utils.book_append_sheet(wb, wsWeekend, '周末空课表');

        // ========== 工作日空课表 ==========
        const weekdayData = [];
        weekdayData.push(['📅 工作日空课表', '', '', '', '', '', '', '', '']);
        weekdayData.push(['导出时间：' + new Date().toLocaleString('zh-CN'), '', '', '', '', '', '', '', '']);
        weekdayData.push(['']);
        weekdayData.push(['时段', '时间', '周一', '周二', '周三', '周四', '周五', '人数']);

        weekdaySlots.forEach(slot => {
            const row = [slot.label, slot.time];
            let totalPeople = 0;
            for (let day = 0; day < 5; day++) {
                const availableStudents = [];
                Object.values(students).forEach(student => {
                    const slotId = `day${day}_slot${slot.id}`;
                    if (student.freeTimeSlots[slotId] && student.freeTimeSlots[slotId].available) {
                        availableStudents.push(`${student.student.name}(${student.student.grade})`);
                    }
                });
                row.push(availableStudents.join('\n'));
                totalPeople += availableStudents.length;
            }
            row.push(totalPeople);
            weekdayData.push(row);
        });

        const wsWeekday = XLSX.utils.aoa_to_sheet(weekdayData);
        
        // 设置列宽
        wsWeekday['!cols'] = [
            { wch: 14 }, { wch: 16 }, { wch: 30 }, { wch: 30 }, { wch: 30 }, { wch: 30 }, { wch: 30 }, { wch: 10 }
        ];

        // 设置行高
        wsWeekday['!rows'] = [];
        for (let i = 0; i < weekdayData.length; i++) {
            if (i < 2) {
                wsWeekday['!rows'].push({ hpt: 25 });
            } else if (i === 3) {
                wsWeekday['!rows'].push({ hpt: 35 });
            } else {
                wsWeekday['!rows'].push({ hpt: 90 });
            }
        }

        // 应用标题样式
        const weekdayTitleStyle = createStyle(
            { fgColor: { rgb: '4472C4' }, patternType: 'solid' },
            { sz: 16, bold: true, color: { rgb: 'FFFFFF' } },
            { horizontal: 'center', vertical: 'center' },
            null
        );
        applyCellStyle(wsWeekday, 'A1', weekdayTitleStyle);
        wsWeekday['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 7 } }];

        // 应用导出时间样式
        applyCellStyle(wsWeekday, 'A2', timeStyle);
        wsWeekday['!merges'].push({ s: { r: 1, c: 0 }, e: { r: 1, c: 7 } });

        // 应用表头样式
        const weekdayHeaderStyle = createStyle(
            { fgColor: { rgb: '5B9BD5' }, patternType: 'solid' },
            { sz: 12, bold: true, color: { rgb: 'FFFFFF' } },
            { horizontal: 'center', vertical: 'center', wrapText: true },
            { top: { style: 'thin', color: { auto: 0 } },
              bottom: { style: 'thin', color: { auto: 0 } },
              left: { style: 'thin', color: { auto: 0 } },
              right: { style: 'thin', color: { auto: 0 } } }
        );
        for (let c = 0; c <= 7; c++) {
            const ref = XLSX.utils.encode_cell({ r: 3, c });
            applyCellStyle(wsWeekday, ref, weekdayHeaderStyle);
        }

        // 应用数据行样式
        for (let r = 4; r < weekdayData.length; r++) {
            const rowStyle = createStyle(
                { fgColor: { rgb: r % 2 === 0 ? 'FFFFFF' : 'F2F2F2' }, patternType: 'solid' },
                { sz: 11 },
                { horizontal: 'left', vertical: 'top', wrapText: true },
                { top: { style: 'thin', color: { auto: 0 } },
                  bottom: { style: 'thin', color: { auto: 0 } },
                  left: { style: 'thin', color: { auto: 0 } },
                  right: { style: 'thin', color: { auto: 0 } } }
            );
            for (let c = 0; c <= 7; c++) {
                const ref = XLSX.utils.encode_cell({ r, c });
                if (weekdayData[r][c]) {
                    applyCellStyle(wsWeekday, ref, rowStyle);
                }
            }
        }

        // 应用边框
        applyBorderToRange(wsWeekday, 3, weekdayData.length - 1, 0, 7);

        XLSX.utils.book_append_sheet(wb, wsWeekday, '工作日空课表');

        // ========== 统计信息 ==========
        const statsData = [
            ['📊 统计信息', '', ''],
            [''],
            ['学生总数', studentCount, ''],
            ['工作日时段数', 35, ''], // 7个时段 × 5天
            ['周末时段数', 12, ''],  // 6个时段 × 2天
            ['总时段数', 47, ''],
            [''],
            ['各年级人数分布', '', ''],
            ['年级', '人数', '占比']
        ];

        // 统计各年级人数
        const gradeCount = {};
        Object.values(students).forEach(student => {
            const grade = student.student.grade || '未知';
            gradeCount[grade] = (gradeCount[grade] || 0) + 1;
        });

        Object.entries(gradeCount).forEach(([grade, count]) => {
            const percentage = ((count / studentCount) * 100).toFixed(1);
            statsData.push([grade, count, percentage + '%']);
        });

        const wsStats = XLSX.utils.aoa_to_sheet(statsData);
        
        // 设置列宽
        wsStats['!cols'] = [
            { wch: 18 }, { wch: 12 }, { wch: 12 }
        ];

        // 设置行高
        wsStats['!rows'] = [];
        for (let i = 0; i < statsData.length; i++) {
            if (i === 0) {
                wsStats['!rows'].push({ hpt: 32 });
            } else if (i === 8) {
                wsStats['!rows'].push({ hpt: 28 });
            } else {
                wsStats['!rows'].push({ hpt: 22 });
            }
        }

        // 应用标题样式
        const statsTitleStyle = createStyle(
            { fgColor: { rgb: 'ED7D31' }, patternType: 'solid' },
            { sz: 16, bold: true, color: { rgb: 'FFFFFF' } },
            { horizontal: 'center', vertical: 'center' },
            null
        );
        applyCellStyle(wsStats, 'A1', statsTitleStyle);
        wsStats['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 2 } }];

        // 应用分区标题样式
        const sectionStyle = createStyle(
            null,
            { sz: 13, bold: true, color: { rgb: '4472C4' } },
            { horizontal: 'left', vertical: 'center' },
            null
        );
        applyCellStyle(wsStats, 'A7', sectionStyle);

        // 应用表头样式
        const statsHeaderStyle = createStyle(
            { fgColor: { rgb: '5B9BD5' }, patternType: 'solid' },
            { sz: 11, bold: true, color: { rgb: 'FFFFFF' } },
            { horizontal: 'center', vertical: 'center' },
            { top: { style: 'thin', color: { auto: 0 } },
              bottom: { style: 'thin', color: { auto: 0 } },
              left: { style: 'thin', color: { auto: 0 } },
              right: { style: 'thin', color: { auto: 0 } } }
        );
        for (let c = 0; c <= 2; c++) {
            const ref = XLSX.utils.encode_cell({ r: 8, c });
            applyCellStyle(wsStats, ref, statsHeaderStyle);
        }

        // 应用数据行样式
        for (let r = 9; r < statsData.length; r++) {
            const rowStyle = createStyle(
                { fgColor: { rgb: r % 2 === 0 ? 'FFFFFF' : 'F8F9FA' }, patternType: 'solid' },
                { sz: 11 },
                { horizontal: 'center', vertical: 'center' },
                { top: { style: 'thin', color: { auto: 0 } },
                  bottom: { style: 'thin', color: { auto: 0 } },
                  left: { style: 'thin', color: { auto: 0 } },
                  right: { style: 'thin', color: { auto: 0 } } }
            );
            for (let c = 0; c <= 2; c++) {
                const ref = XLSX.utils.encode_cell({ r, c });
                applyCellStyle(wsStats, ref, rowStyle);
            }
        }

        // 应用边框
        applyBorderToRange(wsStats, 8, statsData.length - 1, 0, 2);

        XLSX.utils.book_append_sheet(wb, wsStats, '统计信息');

        // 导出文件
        const fileName = '空课表_' + new Date().toISOString().slice(0,10) + '.xlsx';
        XLSX.writeFile(wb, fileName);

        showMessage('空课表已导出成功！', 'success');
    } catch (error) {
        console.error('导出失败:', error);
        showMessage('导出失败：' + error.message, 'error');
    }
}



        // 导出排班结果（Excel格式 - 美化版）
function exportSchedule() {
    if (!scheduleResult) {
        showMessage('请先生成排班', 'error');
        return;
    }

    // 创建工作簿
    const wb = XLSX.utils.book_new();

    // 工作日时间段
    const weekdaySlots = [
        { id: 1, label: '早上', time: '08:30-09:45' },
        { id: 2, label: '第一大节', time: '09:45-11:35' },
        { id: 3, label: '午休', time: '11:35-13:10' },
        { id: 4, label: '第三大节', time: '13:10-14:55' },
        { id: 5, label: '第四大节', time: '14:55-16:45' },
        { id: 6, label: '晚修', time: '16:45-17:40' },
        { id: 7, label: '收底', time: '17:40-20:00' }
    ];

    // 周末时间段
    const weekendSlots = [
        { id: 1, label: '第一节', time: '09:30-11:30' },
        { id: 2, label: '第二节', time: '11:30-13:30' },
        { id: 3, label: '第三节', time: '13:30-15:30' },
        { id: 4, label: '第四节', time: '15:30-17:30' },
        { id: 5, label: '第五节', time: '17:30-19:30' },
        { id: 6, label: '收底', time: '19:30-21:00' }
    ];

    // ========== A区排班表 ==========
    const shopAData = [];
    shopAData.push(['☕ A区值班表', '', '', '', '', '', '', '', '']);
    shopAData.push(['导出时间：' + new Date().toLocaleString('zh-CN'), '', '', '', '', '', '', '', '']);
    shopAData.push(['']);
    
    // 工作日表头
    const headerA = ['时段', '时间'];
    for (let day = 0; day < 5; day++) headerA.push(['周一', '周二', '周三', '周四', '周五'][day]);
    shopAData.push(headerA);

    // 工作日数据行
    for (let row = 0; row < weekdaySlots.length; row++) {
        const slot = weekdaySlots[row];
        const weekdayRow = [slot.label, slot.time];
        for (let day = 0; day < 5; day++) {
            const slotId = `day${day}_slot${slot.id}`;
            const assigned = scheduleResult.scheduleA[slotId]?.assigned || [];
            weekdayRow.push(assigned.map(id => {
                const student = students[id];
                return student ? `${student.student.name}(${student.student.grade})` : '';
            }).join('\n'));
        }
        shopAData.push(weekdayRow);
    }
    
    // 添加空行分隔
    shopAData.push(['']);
    
    // 周末表头
    const weekendHeaderA = ['时段', '时间', '周六', '周日'];
    shopAData.push(weekendHeaderA);

    // 周末数据行
    for (let row = 0; row < weekendSlots.length; row++) {
        const slot = weekendSlots[row];
        const weekendRow = [slot.label, slot.time];
        for (let day = 0; day < 2; day++) {
            const slotId = `day${day + 5}_slot${slot.id}`;
            const assigned = scheduleResult.scheduleA[slotId]?.assigned || [];
            weekendRow.push(assigned.map(id => {
                const student = students[id];
                return student ? `${student.student.name}(${student.student.grade})` : '';
            }).join('\n'));
        }
        shopAData.push(weekendRow);
    }

    const wsShopA = XLSX.utils.aoa_to_sheet(shopAData);
    
    // 设置列宽
    wsShopA['!cols'] = [
        { wch: 14 }, { wch: 16 }, { wch: 35 }, { wch: 35 }, { wch: 35 }, { wch: 35 }, { wch: 35 }
    ];

    // 设置行高
    wsShopA['!rows'] = [];
    for (let i = 0; i < shopAData.length; i++) {
        if (i < 2) {
            wsShopA['!rows'].push({ hpt: 28 });
        } else if (i === 2) {
            wsShopA['!rows'].push({ hpt: 18 });
        } else if (i === 3 || i === 10) {
            wsShopA['!rows'].push({ hpt: 35 });
        } else {
            wsShopA['!rows'].push({ hpt: 100 });
        }
    }

    // 应用标题样式
    const titleStyleA = createStyle(
        { fgColor: { rgb: '4472C4' }, patternType: 'solid' },
        { sz: 20, bold: true, color: { rgb: 'FFFFFF' } },
        { horizontal: 'center', vertical: 'center' },
        null
    );
    applyCellStyle(wsShopA, 'A1', titleStyleA);
    wsShopA['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 8 } }];

    // 应用导出时间样式
    const timeStyleA = createStyle(
        null,
        { sz: 12, color: { rgb: '666666' } },
        { horizontal: 'center', vertical: 'center' },
        null
    );
    applyCellStyle(wsShopA, 'A2', timeStyleA);
    wsShopA['!merges'].push({ s: { r: 1, c: 0 }, e: { r: 1, c: 8 } });

    // 应用表头样式
    const headerStyleA = createStyle(
        { fgColor: { rgb: '5B9BD5' }, patternType: 'solid' },
        { sz: 13, bold: true, color: { rgb: 'FFFFFF' } },
        { horizontal: 'center', vertical: 'center', wrapText: true },
        { top: { style: 'thin', color: { auto: 0 } },
          bottom: { style: 'thin', color: { auto: 0 } },
          left: { style: 'thin', color: { auto: 0 } },
          right: { style: 'thin', color: { auto: 0 } } }
    );
    // 工作日表头
    for (let c = 0; c <= 6; c++) {
        const ref = XLSX.utils.encode_cell({ r: 3, c });
        applyCellStyle(wsShopA, ref, headerStyleA);
    }
    // 周末表头
    for (let c = 0; c <= 3; c++) {
        const ref = XLSX.utils.encode_cell({ r: 10, c });
        applyCellStyle(wsShopA, ref, headerStyleA);
    }

    // 应用数据行样式
    for (let r = 4; r < shopAData.length; r++) {
        if (r === 9) continue;
        const rowStyle = createStyle(
            { fgColor: { rgb: r % 2 === 0 ? 'FFFFFF' : 'F2F2F2' }, patternType: 'solid' },
            { sz: 12 },
            { horizontal: 'left', vertical: 'top', wrapText: true },
            { top: { style: 'thin', color: { auto: 0 } },
              bottom: { style: 'thin', color: { auto: 0 } },
              left: { style: 'thin', color: { auto: 0 } },
              right: { style: 'thin', color: { auto: 0 } } }
        );
        const maxCol = r < 10 ? 6 : 3;
        for (let c = 0; c <= maxCol; c++) {
            const ref = XLSX.utils.encode_cell({ r, c });
            if (shopAData[r][c]) {
                applyCellStyle(wsShopA, ref, rowStyle);
            }
        }
    }

    // 应用边框
    applyBorderToRange(wsShopA, 3, 9, 0, 6);
    applyBorderToRange(wsShopA, 10, shopAData.length - 1, 0, 3);

    XLSX.utils.book_append_sheet(wb, wsShopA, 'A区值班表');

    // ========== B区排班表 ==========
    const shopBData = [];
    shopBData.push(['☕ B区值班表', '', '', '', '', '', '', '', '']);
    shopBData.push(['导出时间：' + new Date().toLocaleString('zh-CN'), '', '', '', '', '', '', '', '']);
    shopBData.push(['']);
    
    // 工作日表头
    const headerB = ['时段', '时间'];
    for (let day = 0; day < 5; day++) headerB.push(['周一', '周二', '周三', '周四', '周五'][day]);
    shopBData.push(headerB);

    // 工作日数据行
    for (let row = 0; row < weekdaySlots.length; row++) {
        const slot = weekdaySlots[row];
        const weekdayRow = [slot.label, slot.time];
        for (let day = 0; day < 5; day++) {
            const slotId = `day${day}_slot${slot.id}`;
            const assigned = scheduleResult.scheduleB[slotId]?.assigned || [];
            weekdayRow.push(assigned.map(id => {
                const student = students[id];
                return student ? `${student.student.name}(${student.student.grade})` : '';
            }).join('\n'));
        }
        shopBData.push(weekdayRow);
    }
    
    // 添加空行分隔
    shopBData.push(['']);
    
    // 周末表头
    const weekendHeaderB = ['时段', '时间', '周六', '周日'];
    shopBData.push(weekendHeaderB);

    // 周末数据行
    for (let row = 0; row < weekendSlots.length; row++) {
        const slot = weekendSlots[row];
        const weekendRow = [slot.label, slot.time];
        for (let day = 0; day < 2; day++) {
            const slotId = `day${day + 5}_slot${slot.id}`;
            const assigned = scheduleResult.scheduleB[slotId]?.assigned || [];
            weekendRow.push(assigned.map(id => {
                const student = students[id];
                return student ? `${student.student.name}(${student.student.grade})` : '';
            }).join('\n'));
        }
        shopBData.push(weekendRow);
    }

    const wsShopB = XLSX.utils.aoa_to_sheet(shopBData);
    
    // 设置列宽
    wsShopB['!cols'] = [
        { wch: 14 }, { wch: 16 }, { wch: 35 }, { wch: 35 }, { wch: 35 }, { wch: 35 }, { wch: 35 }
    ];

    // 设置行高
    wsShopB['!rows'] = [];
    for (let i = 0; i < shopBData.length; i++) {
        if (i < 2) {
            wsShopB['!rows'].push({ hpt: 28 });
        } else if (i === 2) {
            wsShopB['!rows'].push({ hpt: 18 });
        } else if (i === 3 || i === 10) {
            wsShopB['!rows'].push({ hpt: 35 });
        } else {
            wsShopB['!rows'].push({ hpt: 100 });
        }
    }

    // 应用标题样式
    const titleStyleB = createStyle(
        { fgColor: { rgb: 'ED7D31' }, patternType: 'solid' },
        { sz: 20, bold: true, color: { rgb: 'FFFFFF' } },
        { horizontal: 'center', vertical: 'center' },
        null
    );
    applyCellStyle(wsShopB, 'A1', titleStyleB);
    wsShopB['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 8 } }];

    // 应用导出时间样式
    const timeStyleB = createStyle(
        null,
        { sz: 12, color: { rgb: '666666' } },
        { horizontal: 'center', vertical: 'center' },
        null
    );
    applyCellStyle(wsShopB, 'A2', timeStyleB);
    wsShopB['!merges'].push({ s: { r: 1, c: 0 }, e: { r: 1, c: 8 } });

    // 应用表头样式
    const headerStyleB = createStyle(
        { fgColor: { rgb: '5B9BD5' }, patternType: 'solid' },
        { sz: 13, bold: true, color: { rgb: 'FFFFFF' } },
        { horizontal: 'center', vertical: 'center', wrapText: true },
        { top: { style: 'thin', color: { auto: 0 } },
          bottom: { style: 'thin', color: { auto: 0 } },
          left: { style: 'thin', color: { auto: 0 } },
          right: { style: 'thin', color: { auto: 0 } } }
    );
    // 工作日表头
    for (let c = 0; c <= 6; c++) {
        const ref = XLSX.utils.encode_cell({ r: 3, c });
        applyCellStyle(wsShopB, ref, headerStyleB);
    }
    // 周末表头
    for (let c = 0; c <= 3; c++) {
        const ref = XLSX.utils.encode_cell({ r: 10, c });
        applyCellStyle(wsShopB, ref, headerStyleB);
    }

    // 应用数据行样式
    for (let r = 4; r < shopBData.length; r++) {
        if (r === 9) continue;
        const rowStyle = createStyle(
            { fgColor: { rgb: r % 2 === 0 ? 'FFFFFF' : 'F2F2F2' }, patternType: 'solid' },
            { sz: 12 },
            { horizontal: 'left', vertical: 'top', wrapText: true },
            { top: { style: 'thin', color: { auto: 0 } },
              bottom: { style: 'thin', color: { auto: 0 } },
              left: { style: 'thin', color: { auto: 0 } },
              right: { style: 'thin', color: { auto: 0 } } }
        );
        const maxCol = r < 10 ? 6 : 3;
        for (let c = 0; c <= maxCol; c++) {
            const ref = XLSX.utils.encode_cell({ r, c });
            if (shopBData[r][c]) {
                applyCellStyle(wsShopB, ref, rowStyle);
            }
        }
    }

    // 应用边框
    applyBorderToRange(wsShopB, 3, 9, 0, 6);
    applyBorderToRange(wsShopB, 10, shopBData.length - 1, 0, 3);

    XLSX.utils.book_append_sheet(wb, wsShopB, 'B区值班表');

    // ========== 统计信息（美化版）==========
    const statsData = [
        ['📊 排班统计信息', '', '', '', ''],
        [''],
        ['⚙️ 配置参数', '', '', ''],
        ['每店每时段最少人数', scheduleConfig.minPeople, '', ''],
        ['每店每时段最多人数', scheduleConfig.maxPeople, '', ''],
        ['每人每周最多班次', scheduleConfig.maxShiftsPerWeek || '无限制', '', ''],
        ['每人每天最多班次', scheduleConfig.maxShiftsPerDay || 3, '', ''],
        ['是否包含周末', scheduleConfig.includeWeekend ? '是' : '否', '', ''],
        ['年级权重（大一）', Math.round(scheduleConfig.gradeWeights['大一'] * 100) + '%', '', ''],
        ['年级权重（大二）', Math.round(scheduleConfig.gradeWeights['大二'] * 100) + '%', '', ''],
        ['年级权重（大三及以上）', Math.round((scheduleConfig.gradeWeights['大三'] + scheduleConfig.gradeWeights['大四']) * 100) + '%', '', ''],
        [''],
        ['📈 统计数据', '', '', ''],
        ['学生总数', Object.keys(students).length, '', ''],
        ['A区总班次', scheduleResult.statistics.totalShiftsA, '', ''],
        ['B区总班次', scheduleResult.statistics.totalShiftsB, '', ''],
        ['总班次', scheduleResult.statistics.totalShiftsA + scheduleResult.statistics.totalShiftsB, '', ''],
        ['覆盖率', (scheduleResult.statistics.coverageRate * 100).toFixed(2) + '%', '', ''],
        ['未满足时段数', scheduleResult.statistics.unfulfilledSlots.length, '', ''],
        ['平均每人班次', ((scheduleResult.statistics.totalShiftsA + scheduleResult.statistics.totalShiftsB) / Object.keys(students).length).toFixed(1), '', ''],
        [''],
        ['👥 学生值班次数统计', '', '', '', ''],
        ['序号', '姓名', '年级', 'A区次数', 'B区次数', '总次数', '平均每天']
    ];

    Object.entries(scheduleResult.statistics.studentStats).forEach(([name, stat], index) => {
        const student = students[name];
        const avgPerDay = (stat.totalShifts / 7).toFixed(1);
        statsData.push([index + 1, name, student?.student.grade || '', stat.shiftsA || 0, stat.shiftsB || 0, stat.totalShifts, avgPerDay]);
    });

    const wsStats = XLSX.utils.aoa_to_sheet(statsData);
    
    // 设置列宽
    wsStats['!cols'] = [
        { wch: 8 }, { wch: 15 }, { wch: 15 }, { wch: 12 }, { wch: 12 }, { wch: 10 }, { wch: 12 }
    ];

    // 设置行高
    wsStats['!rows'] = [];
    for (let i = 0; i < statsData.length; i++) {
        if (i === 0) {
            wsStats['!rows'].push({ hpt: 32 });
        } else if (i >= 3 && i <= 10) {
            wsStats['!rows'].push({ hpt: 24 });
        } else if (i === 12 || i === 21) {
            wsStats['!rows'].push({ hpt: 28 });
        } else {
            wsStats['!rows'].push({ hpt: 20 });
        }
    }

    // 应用标题样式
    const statsTitleStyle = createStyle(
        { fgColor: { rgb: '70AD47' }, patternType: 'solid' },
        { sz: 16, bold: true, color: { rgb: 'FFFFFF' } },
        { horizontal: 'center', vertical: 'center' },
        null
    );
    applyCellStyle(wsStats, 'A1', statsTitleStyle);
    wsStats['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 4 } }];

    // 应用分区标题样式
    const sectionStyle = createStyle(
        null,
        { sz: 13, bold: true, color: { rgb: '4472C4' } },
        { horizontal: 'left', vertical: 'center' },
        null
    );
    applyCellStyle(wsStats, 'A3', sectionStyle);
    applyCellStyle(wsStats, 'A12', sectionStyle);
    applyCellStyle(wsStats, 'A21', sectionStyle);

    // 应用表头样式
    const statsHeaderStyle = createStyle(
        { fgColor: { rgb: '5B9BD5' }, patternType: 'solid' },
        { sz: 11, bold: true, color: { rgb: 'FFFFFF' } },
        { horizontal: 'center', vertical: 'center' },
        null
    );
    for (let c = 0; c <= 6; c++) {
        const ref = XLSX.utils.encode_cell({ r: 21, c });
        applyCellStyle(wsStats, ref, statsHeaderStyle);
    }

    // 应用数据行样式
    for (let r = 22; r < statsData.length; r++) {
        const rowStyle = createStyle(
            { fgColor: { rgb: r % 2 === 0 ? 'FFFFFF' : 'F8F9FA' }, patternType: 'solid' },
            { sz: 10 },
            { horizontal: 'center', vertical: 'center' },
            null
        );
        for (let c = 0; c <= 6; c++) {
            const ref = XLSX.utils.encode_cell({ r, c });
            applyCellStyle(wsStats, ref, rowStyle);
        }
    }

    // 应用边框
    applyBorderToRange(wsStats, 21, statsData.length - 1, 0, 6);

    XLSX.utils.book_append_sheet(wb, wsStats, '统计信息');

    // 导出文件
    const fileName = '排班表_' + new Date().toISOString().slice(0,10) + '.xlsx';
    XLSX.writeFile(wb, fileName);

    showMessage('导出成功！', 'success');
}

// 导出排班结果（JSON格式）
function exportScheduleJson() {
    if (!scheduleResult) {
        showMessage('请先生成排班', 'error');
        return;
    }

    const data = {
        version: '1.0',
        generatedAt: new Date().toISOString(),
        config: scheduleConfig,
        schedule: scheduleResult
    };

    const jsonStr = JSON.stringify(data, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = '排班结果.json';
    link.click();
    URL.revokeObjectURL(url);

    showMessage('导出成功！', 'success');
}

// 清空所有数据
function clearAll() {
    confirmAction(
        '确定要清空所有数据吗？此操作不可恢复！',
        () => {
            students = {};
            scheduleResult = null;

            updateStudentList();
            updateStats();
            updateScheduleResult();
            updateStatistics();

            // 禁用导出按钮
            document.getElementById('btnExportCsv').disabled = true;
            document.getElementById('btnExportJson').disabled = true;

            showMessage('已清空所有数据', 'success');
        }
    );
}

// 打开配置弹窗
function openConfigModal() {
    document.getElementById('configModal').style.display = 'flex';
    // 加载当前配置
    document.getElementById('configMinPeople').value = scheduleConfig.minPeople;
    document.getElementById('configMaxPeople').value = scheduleConfig.maxPeople;
    document.getElementById('configMaxShiftsPerWeek').value = scheduleConfig.maxShiftsPerWeek;
    document.getElementById('configMaxShiftsPerDay').value = scheduleConfig.maxShiftsPerDay || 3;
    document.getElementById('configMinShopShiftsPerWeek').value = scheduleConfig.minShopShiftsPerWeek;
    document.getElementById('configMaxConsecutiveDays').value = scheduleConfig.maxConsecutiveDays;
    document.getElementById('configIncludeWeekend').checked = scheduleConfig.includeWeekend;
    document.getElementById('configStrictGradeMatch').checked = scheduleConfig.strictGradeMatch;
    document.getElementById('configGrade1Weight').value = Math.round(scheduleConfig.gradeWeights['大一'] * 100);
    document.getElementById('configGrade2Weight').value = Math.round(scheduleConfig.gradeWeights['大二'] * 100);
    document.getElementById('configGrade3Weight').value = Math.round((scheduleConfig.gradeWeights['大三'] + scheduleConfig.gradeWeights['大四']) * 100);
    
    // 滑块值显示
    document.getElementById('configCoverageWeight').value = scheduleConfig.evaluationWeights.coverage;
    document.getElementById('configCoverageWeightValue').textContent = scheduleConfig.evaluationWeights.coverage;
    document.getElementById('configBalanceWeight').value = scheduleConfig.evaluationWeights.workloadBalance;
    document.getElementById('configBalanceWeightValue').textContent = scheduleConfig.evaluationWeights.workloadBalance;
    document.getElementById('configGradeWeight').value = scheduleConfig.evaluationWeights.gradeMatch;
    document.getElementById('configGradeWeightValue').textContent = scheduleConfig.evaluationWeights.gradeMatch;
    document.getElementById('configCrossShopWeight').value = scheduleConfig.evaluationWeights.avoidCrossShop;
    document.getElementById('configCrossShopWeightValue').textContent = scheduleConfig.evaluationWeights.avoidCrossShop;
    document.getElementById('configPeopleBalanceWeight').value = scheduleConfig.evaluationWeights.peopleBalance;
    document.getElementById('configPeopleBalanceWeightValue').textContent = scheduleConfig.evaluationWeights.peopleBalance;
    document.getElementById('configAvoidConsecutiveWeight').value = scheduleConfig.evaluationWeights.avoidConsecutive;
    document.getElementById('configAvoidConsecutiveWeightValue').textContent = scheduleConfig.evaluationWeights.avoidConsecutive;
    
    // 算法参数
    document.getElementById('configMaxIterations').value = scheduleConfig.algorithmParams.maxIterations;
    document.getElementById('configCoolingRate').value = scheduleConfig.algorithmParams.coolingRate;
    document.getElementById('configEarlyStopIterations').value = scheduleConfig.algorithmParams.earlyStopIterations;
}

// 关闭配置弹窗
function closeConfigModal() {
    document.getElementById('configModal').style.display = 'none';
}

// 保存配置
function saveConfig() {
    // 验证年级权重总和
    const grade1Weight = parseInt(document.getElementById('configGrade1Weight').value) || 0;
    const grade2Weight = parseInt(document.getElementById('configGrade2Weight').value) || 0;
    const grade3Weight = parseInt(document.getElementById('configGrade3Weight').value) || 0;
    
    if (grade1Weight + grade2Weight + grade3Weight !== 100) {
        showMessage('年级权重总和必须等于100%', 'error');
        return;
    }
    
    // 保存配置
    scheduleConfig.minPeople = parseInt(document.getElementById('configMinPeople').value) || 1;
    scheduleConfig.maxPeople = parseInt(document.getElementById('configMaxPeople').value) || 3;
    scheduleConfig.maxShiftsPerWeek = parseInt(document.getElementById('configMaxShiftsPerWeek').value) || 12;
    scheduleConfig.maxShiftsPerDay = parseInt(document.getElementById('configMaxShiftsPerDay').value) || 3;
    scheduleConfig.minShopShiftsPerWeek = parseInt(document.getElementById('configMinShopShiftsPerWeek').value) || 0;
    scheduleConfig.maxConsecutiveDays = parseInt(document.getElementById('configMaxConsecutiveDays').value) || 3;
    scheduleConfig.includeWeekend = document.getElementById('configIncludeWeekend').checked;
    scheduleConfig.strictGradeMatch = document.getElementById('configStrictGradeMatch').checked;
    
    scheduleConfig.gradeWeights = {
        '大一': grade1Weight / 100,
        '大二': grade2Weight / 100,
        '大三': grade3Weight * 0.6 / 100,
        '大四': grade3Weight * 0.4 / 100
    };
    
    scheduleConfig.evaluationWeights = {
        coverage: parseInt(document.getElementById('configCoverageWeight').value),
        workloadBalance: parseInt(document.getElementById('configBalanceWeight').value),
        gradeMatch: parseInt(document.getElementById('configGradeWeight').value),
        avoidCrossShop: parseInt(document.getElementById('configCrossShopWeight').value),
        peopleBalance: parseInt(document.getElementById('configPeopleBalanceWeight').value) || 30,
        avoidConsecutive: parseInt(document.getElementById('configAvoidConsecutiveWeight').value) || 20
    };
    
    scheduleConfig.algorithmParams = {
        maxIterations: parseInt(document.getElementById('configMaxIterations').value) || 2000,
        coolingRate: parseFloat(document.getElementById('configCoolingRate').value) || 0.99,
        earlyStopIterations: parseInt(document.getElementById('configEarlyStopIterations').value) || 300
    };
    
    closeConfigModal();
    showMessage('配置已保存', 'success');
}

// 重置配置
function resetConfig() {
    document.getElementById('configMinPeople').value = 1;
    document.getElementById('configMaxPeople').value = 3;
    document.getElementById('configMaxShiftsPerWeek').value = 12;
    document.getElementById('configMaxShiftsPerDay').value = 3;
    document.getElementById('configMinShopShiftsPerWeek').value = 0;
    document.getElementById('configMaxConsecutiveDays').value = 3;
    document.getElementById('configIncludeWeekend').checked = true;
    document.getElementById('configStrictGradeMatch').checked = true;
    document.getElementById('configGrade1Weight').value = 30;
    document.getElementById('configGrade2Weight').value = 40;
    document.getElementById('configGrade3Weight').value = 30;
    
    document.getElementById('configCoverageWeight').value = 100;
    document.getElementById('configCoverageWeightValue').textContent = '100';
    document.getElementById('configBalanceWeight').value = 50;
    document.getElementById('configBalanceWeightValue').textContent = '50';
    document.getElementById('configGradeWeight').value = 40;
    document.getElementById('configGradeWeightValue').textContent = '40';
    document.getElementById('configCrossShopWeight').value = 30;
    document.getElementById('configCrossShopWeightValue').textContent = '30';
    document.getElementById('configPeopleBalanceWeight').value = 30;
    document.getElementById('configPeopleBalanceWeightValue').textContent = '30';
    document.getElementById('configAvoidConsecutiveWeight').value = 20;
    document.getElementById('configAvoidConsecutiveWeightValue').textContent = '20';
    
    document.getElementById('configMaxIterations').value = 2000;
    document.getElementById('configCoolingRate').value = 0.99;
    document.getElementById('configEarlyStopIterations').value = 300;
    
    showMessage('已重置为默认配置', 'info');
}

// 滑块值更新
document.addEventListener('DOMContentLoaded', () => {
    // 滑块值实时显示
    ['configCoverageWeight', 'configBalanceWeight', 'configGradeWeight', 'configCrossShopWeight', 'configPeopleBalanceWeight', 'configAvoidConsecutiveWeight'].forEach(id => {
        const input = document.getElementById(id);
        const display = document.getElementById(id + 'Value');
        if (input && display) {
            input.addEventListener('input', () => {
                display.textContent = input.value;
            });
        }
    });
});

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', () => {
    updateStudentList();
    updateStats();
});

// 导出空课表为PNG图片
function exportAvailableToPng() {
    const availableTableBody = document.getElementById('availableTableBody');
    
    if (!availableTableBody || availableTableBody.innerHTML.trim() === '') {
        showMessage('请先生成空课表', 'error');
        return;
    }

    showMessage('正在生成图片，请稍候...', 'info');

    // 临时取消contenteditable和编辑模式按钮，确保导出完整内容
    const wasEditable = availableTableBody.getAttribute('contenteditable');
    availableTableBody.setAttribute('contenteditable', 'false');

    // 临时移除编辑模式的按钮
    const deleteBtns = availableTableBody.querySelectorAll('.person-delete-btn');
    const manageBtns = availableTableBody.querySelectorAll('.slot-manage-btn');
    deleteBtns.forEach(btn => btn.style.display = 'none');
    manageBtns.forEach(btn => btn.style.display = 'none');

    // 获取完整的滚动高度
    const scrollHeight = availableTableBody.scrollHeight;
    const scrollWidth = availableTableBody.scrollWidth;

    // 使用html2canvas将内容转换为canvas
    html2canvas(availableTableBody, {
        scale: 3, // 高清导出，3倍缩放
        backgroundColor: '#ffffff',
        useCORS: true,
        logging: false,
        windowWidth: scrollWidth + 100,
        windowHeight: scrollHeight + 100,
        scrollX: 0,
        scrollY: 0,
        onclone: (clonedDoc) => {
            // 在克隆的文档中移除contenteditable
            const clonedElement = clonedDoc.getElementById('availableTableBody');
            if (clonedElement) {
                clonedElement.removeAttribute('contenteditable');
                clonedElement.style.overflow = 'visible';
                clonedElement.style.height = 'auto';
            }
            // 确保所有内容可见
            const clonedContainer = clonedElement.querySelector('.available-table-container');
            if (clonedContainer) {
                clonedContainer.style.height = 'auto';
                clonedContainer.style.overflow = 'visible';
            }
        }
    }).then(canvas => {
        // 恢复编辑模式按钮显示
        deleteBtns.forEach(btn => btn.style.display = '');
        manageBtns.forEach(btn => btn.style.display = '');

        // 恢复contenteditable
        if (wasEditable) {
            availableTableBody.setAttribute('contenteditable', 'true');
        }

        // 创建下载链接
        const link = document.createElement('a');
        link.download = '空课表_' + new Date().toISOString().slice(0,10) + '.png';
        link.href = canvas.toDataURL('image/png', 1.0);
        link.click();

        showMessage('空课表PNG导出成功！', 'success');
    }).catch(error => {
        // 恢复contenteditable
        if (wasEditable) {
            availableTableBody.setAttribute('contenteditable', 'true');
        }
        console.error('导出PNG失败:', error);
        showMessage('导出PNG失败：' + error.message, 'error');
    });
}

// 导出排班表为PNG图片（总览）
function exportScheduleToPng() {
    if (!scheduleResult) {
        showMessage('请先生成排班', 'error');
        return;
    }

    const resultTable = document.getElementById('resultTable');
    
    if (!resultTable || resultTable.style.display === 'none') {
        showMessage('请先生成排班', 'error');
        return;
    }

    showMessage('正在生成图片，请稍候...', 'info');

    // 临时取消contenteditable和编辑模式按钮
    const resultTableBodyA = document.getElementById('resultTableBodyA');
    const resultTableBodyB = document.getElementById('resultTableBodyB');
    const wasEditableA = resultTableBodyA?.getAttribute('contenteditable');
    const wasEditableB = resultTableBodyB?.getAttribute('contenteditable');
    
    if (wasEditableA) resultTableBodyA.setAttribute('contenteditable', 'false');
    if (wasEditableB) resultTableBodyB.setAttribute('contenteditable', 'false');

    // 临时移除编辑模式的按钮
    const deleteBtnsA = resultTableBodyA?.querySelectorAll('.person-delete-btn') || [];
    const manageBtnsA = resultTableBodyA?.querySelectorAll('.slot-manage-btn') || [];
    const deleteBtnsB = resultTableBodyB?.querySelectorAll('.person-delete-btn') || [];
    const manageBtnsB = resultTableBodyB?.querySelectorAll('.slot-manage-btn') || [];
    
    deleteBtnsA.forEach(btn => btn.style.display = 'none');
    manageBtnsA.forEach(btn => btn.style.display = 'none');
    deleteBtnsB.forEach(btn => btn.style.display = 'none');
    manageBtnsB.forEach(btn => btn.style.display = 'none');

    // 获取完整的滚动高度和宽度
    const scrollHeight = Math.max(resultTable.scrollHeight, resultTableBodyA?.scrollHeight || 0, resultTableBodyB?.scrollHeight || 0);
    const scrollWidth = Math.max(resultTable.scrollWidth, resultTableBodyA?.scrollWidth || 0, resultTableBodyB?.scrollWidth || 0);

    // 使用html2canvas将内容转换为canvas
    html2canvas(resultTable, {
        scale: 3, // 高清导出，3倍缩放
        backgroundColor: '#ffffff',
        useCORS: true,
        logging: false,
        windowWidth: Math.max(scrollWidth + 100, 2000),
        windowHeight: scrollHeight + 100,
        scrollX: 0,
        scrollY: 0,
        onclone: (clonedDoc) => {
            // 在克隆的文档中移除contenteditable
            const clonedA = clonedDoc.getElementById('resultTableBodyA');
            const clonedB = clonedDoc.getElementById('resultTableBodyB');
            if (clonedA) {
                clonedA.removeAttribute('contenteditable');
                clonedA.style.overflow = 'visible';
                clonedA.style.height = 'auto';
            }
            if (clonedB) {
                clonedB.removeAttribute('contenteditable');
                clonedB.style.overflow = 'visible';
                clonedB.style.height = 'auto';
            }
        }
    }).then(canvas => {
        // 恢复编辑模式按钮显示
        deleteBtnsA.forEach(btn => btn.style.display = '');
        manageBtnsA.forEach(btn => btn.style.display = '');
        deleteBtnsB.forEach(btn => btn.style.display = '');
        manageBtnsB.forEach(btn => btn.style.display = '');

        // 恢复contenteditable
        if (wasEditableA) resultTableBodyA.setAttribute('contenteditable', 'true');
        if (wasEditableB) resultTableBodyB.setAttribute('contenteditable', 'true');

        // 创建下载链接
        const link = document.createElement('a');
        link.download = '排班表_双店_' + new Date().toISOString().slice(0,10) + '.png';
        link.href = canvas.toDataURL('image/png', 1.0);
        link.click();

        showMessage('排班表PNG导出成功！', 'success');
    }).catch(error => {
        // 恢复contenteditable
        if (wasEditableA) resultTableBodyA.setAttribute('contenteditable', 'true');
        if (wasEditableB) resultTableBodyB.setAttribute('contenteditable', 'true');
        console.error('导出PNG失败:', error);
        showMessage('导出PNG失败：' + error.message, 'error');
    });
}

// 导出单个店铺排班表为PNG图片
function exportShopScheduleToPng(shop) {
    if (!scheduleResult) {
        showMessage('请先生成排班', 'error');
        return;
    }

    const resultTableBody = document.getElementById(`resultTableBody${shop}`);
    const shopLabel = shop === 'A' ? 'A区' : 'B区';
    
    if (!resultTableBody || resultTableBody.innerHTML.trim() === '') {
        showMessage(`请先生成${shopLabel}排班`, 'error');
        return;
    }

    showMessage(`正在生成${shopLabel}图片，请稍候...`, 'info');

    // 临时取消contenteditable以确保导出时内容不闪烁
    const wasEditable = resultTableBody.getAttribute('contenteditable');
    resultTableBody.setAttribute('contenteditable', 'false');

    // 使用html2canvas将内容转换为canvas
    html2canvas(resultTableBody, {
        scale: 3, // 高清导出，3倍缩放
        backgroundColor: '#ffffff',
        useCORS: true,
        logging: false,
        onclone: (clonedDoc) => {
            // 在克隆的文档中移除contenteditable
            const clonedElement = clonedDoc.getElementById(`resultTableBody${shop}`);
            if (clonedElement) {
                clonedElement.removeAttribute('contenteditable');
            }
        }
    }).then(canvas => {
        // 恢复contenteditable
        if (wasEditable) {
            resultTableBody.setAttribute('contenteditable', 'true');
        }

        // 创建下载链接
        const link = document.createElement('a');
        link.download = `排班表_${shopLabel}_` + new Date().toISOString().slice(0,10) + '.png';
        link.href = canvas.toDataURL('image/png', 1.0);
        link.click();

        showMessage(`${shopLabel}排班表PNG导出成功！`, 'success');
    }).catch(error => {
        // 恢复contenteditable
        if (wasEditable) {
            resultTableBody.setAttribute('contenteditable', 'true');
        }
        console.error('导出PNG失败:', error);
        showMessage('导出PNG失败：' + error.message, 'error');
    });
}