/**
 * 排班引擎 - 双店排班核心算法实现（增强版）
 */
class ScheduleEngine {
    constructor(students, config) {
        this.students = students;
        this.config = config;
        this.timeSlots = this.generateTimeSlots();
        
        // 天数索引映射
        this.dayIndices = { mon: 0, tue: 1, wed: 2, thu: 3, fri: 4, sat: 5, sun: 6 };
        
        // 年级权重配置
        this.gradeWeights = config.gradeWeights || {
            '大一': 0.3,
            '大二': 0.4,
            '大三': 0.2,
            '大四': 0.1
        };
        
        // 评估权重配置
        this.evaluationWeights = config.evaluationWeights || {
            coverage: 100,
            workloadBalance: 50,
            gradeMatch: 30,
            avoidCrossShop: 40,
            peopleBalance: 60
        };
    }
    
    /**
     * 从 slotId 获取天数索引
     */
    getDayIndexFromSlotId(slotId) {
        // slotId 格式: day0_slot1, day1_slot2, etc.
        const dayNum = parseInt(slotId.split('_')[0].replace('day', ''));
        return dayNum;
    }
    
    /**
     * 计算学生在某天的值班次数
     */
    getStudentDailyShifts(scheduleObj, studentId, dayIndex) {
        const { scheduleA, scheduleB } = scheduleObj;
        let count = 0;
        
        for (const slotId in scheduleA) {
            const slotDayIndex = this.getDayIndexFromSlotId(slotId);
            if (slotDayIndex === dayIndex) {
                if (scheduleA[slotId].assigned.includes(studentId)) count++;
                if (scheduleB[slotId].assigned.includes(studentId)) count++;
            }
        }
        
        return count;
    }
    
    /**
     * 计算所有学生每天的值班次数统计
     */
    calculateAllDailyShifts(scheduleObj) {
        const dailyShifts = {};
        
        Object.keys(this.students).forEach(studentId => {
            dailyShifts[studentId] = new Array(7).fill(0);
        });
        
        const { scheduleA, scheduleB } = scheduleObj;
        
        for (const slotId in scheduleA) {
            const dayIndex = this.getDayIndexFromSlotId(slotId);
            
            scheduleA[slotId].assigned.forEach(studentId => {
                if (dailyShifts[studentId]) {
                    dailyShifts[studentId][dayIndex]++;
                }
            });
            
            scheduleB[slotId].assigned.forEach(studentId => {
                if (dailyShifts[studentId]) {
                    dailyShifts[studentId][dayIndex]++;
                }
            });
        }
        
        return dailyShifts;
    }

    /**
     * 生成时间段配置（支持动态配置）
     */
    generateTimeSlots() {
        const slots = [];
        const days = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
        
        // 是否包含周末
        const includeWeekend = this.config.includeWeekend !== false;
        
        // 自定义时间段或使用默认配置
        const customPeriods = this.config.customPeriods;

        // 周一到周五的时间段
        const weekdayPeriods = customPeriods ? customPeriods.weekday : [
            { num: 1, start: '08:30', end: '09:45', label: '早上' },
            { num: 2, start: '09:45', end: '11:35', label: '第一大节' },
            { num: 3, start: '11:35', end: '13:10', label: '午休' },
            { num: 4, start: '13:10', end: '14:55', label: '第三大节' },
            { num: 5, start: '14:55', end: '16:45', label: '第四大节' },
            { num: 6, start: '16:45', end: '17:40', label: '晚修' },
            { num: 7, start: '17:40', end: '20:00', label: '收底' }
        ];

        // 周末的时间段
        const weekendPeriods = customPeriods ? customPeriods.weekend : [
            { num: 1, start: '09:30', end: '11:30', label: '第一节' },
            { num: 2, start: '11:30', end: '13:30', label: '第二节' },
            { num: 3, start: '13:30', end: '15:30', label: '第三节' },
            { num: 4, start: '15:30', end: '17:30', label: '第四节' },
            { num: 5, start: '17:30', end: '19:30', label: '第五节' },
            { num: 6, start: '19:30', end: '21:00', label: '收底' }
        ];

        const daysToInclude = includeWeekend ? days : days.slice(0, 5);

        daysToInclude.forEach((day, dayIndex) => {
            // 根据星期几选择对应的时间段
            const periods = (dayIndex >= 0 && dayIndex <= 4) ? weekdayPeriods : weekendPeriods;

            periods.forEach(period => {
                const slotId = `day${dayIndex}_slot${period.num}`;
                slots.push({
                    id: slotId,
                    day: day,
                    period: period.num,
                    startTime: period.start,
                    endTime: period.end,
                    label: `${this.getDayLabel(day)}${period.label}`
                });
            });
        });

        return slots;
    }

    /**
     * 获取星期标签
     */
    getDayLabel(day) {
        const labels = {
            mon: '周一',
            tue: '周二',
            wed: '周三',
            thu: '周四',
            fri: '周五',
            sat: '周六',
            sun: '周日'
        };
        return labels[day] || day;
    }

    /**
     * 解析学生年级（从grade字段中提取年级信息）
     */
    parseStudentGrade(gradeString) {
        if (!gradeString) return '其他';
        
        // 尝试匹配"大一"、"大二"、"大三"、"大四"
        if (gradeString.includes('大一') || gradeString.includes('1班')) return '大一';
        if (gradeString.includes('大二') || gradeString.includes('2班')) return '大二';
        if (gradeString.includes('大三') || gradeString.includes('3班')) return '大三';
        if (gradeString.includes('大四') || gradeString.includes('4班')) return '大四';
        
        // 默认返回大二
        return '大二';
    }

    /**
     * 计算学生的年级权重
     */
    getStudentGradeWeight(studentId) {
        const student = this.students[studentId];
        if (!student || !student.student) return 0.25; // 默认权重
        
        const grade = this.parseStudentGrade(student.student.grade);
        return this.gradeWeights[grade] || 0.25;
    }

    /**
     * 生成排班表（主函数）
     */
    async generateSchedule(progressCallback) {
        console.log('开始排班...');

        // 阶段1: 贪心初始化（考虑年级权重）
        if (progressCallback) progressCallback('阶段1: 贪心初始化', 10);
        let schedule = this.greedyInitialization();
        console.log(`初始覆盖率: ${this.calculateCoverage(schedule) * 100}%`);

        // 阶段2: 约束修复
        if (progressCallback) progressCallback('阶段2: 约束修复', 30);
        schedule = this.constraintRepair(schedule);
        console.log(`修复后覆盖率: ${this.calculateCoverage(schedule) * 100}%`);

        // 阶段2.5: 年级比例严格匹配（如果启用）
        if (this.config.strictGradeMatch) {
            if (progressCallback) progressCallback('阶段2.5: 年级比例匹配', 35);
            schedule = this.enforceGradeRatio(schedule);
            console.log(`年级匹配后覆盖率: ${this.calculateCoverage(schedule) * 100}%`);
        }

        // 阶段3: 局部搜索优化（增加迭代次数，考虑年级匹配）
        if (progressCallback) progressCallback('阶段3: 局部搜索优化', 40);
        schedule = this.localSearchOptimization(schedule, progressCallback);
        console.log(`优化后覆盖率: ${this.calculateCoverage(schedule) * 100}%`);
        console.log(`最终评分: ${this.evaluateSchedule(schedule)}`);

        // 阶段4: 生成统计信息
        if (progressCallback) progressCallback('阶段4: 生成统计信息', 90);
        schedule.statistics = this.generateStatistics(schedule);

        if (progressCallback) progressCallback('完成', 100);

        return schedule;
    }

    /**
     * 阶段1: 贪心初始化 - 双店排班（考虑年级权重和每天限制）
     */
    greedyInitialization() {
        const scheduleA = {};
        const scheduleB = {};
        this.timeSlots.forEach(slot => {
            scheduleA[slot.id] = { slot: slot, assigned: [] };
            scheduleB[slot.id] = { slot: slot, assigned: [] };
        });

        const studentWorkloadA = {};
        const studentWorkloadB = {};
        // 每天值班次数统计
        const studentDailyShifts = {};
        
        Object.keys(this.students).forEach(studentId => {
            studentWorkloadA[studentId] = 0;
            studentWorkloadB[studentId] = 0;
            studentDailyShifts[studentId] = new Array(7).fill(0);
        });

        const maxPerDay = this.config.maxShiftsPerDay || 3;
        const maxPerWeek = this.config.maxShiftsPerWeek || 12;

        // 按难度排序时段（可用人数从少到多）
        const sortedSlots = [...this.timeSlots].sort((a, b) => {
            return this.countAvailableStudents(a.id) - this.countAvailableStudents(b.id);
        });

        for (const slot of sortedSlots) {
            const dayIndex = this.getDayIndexFromSlotId(slot.id);
            
            // 获取可用学生（排除已达上限的）
            const available = [];
            for (const [studentId, student] of Object.entries(this.students)) {
                const slotInfo = student.freeTimeSlots[slot.id];
                if (!slotInfo || !slotInfo.available) continue;
                
                // 检查每周上限
                const totalWorkload = studentWorkloadA[studentId] + studentWorkloadB[studentId];
                if (totalWorkload >= maxPerWeek) continue;
                
                // 检查每天上限
                if (studentDailyShifts[studentId][dayIndex] >= maxPerDay) continue;
                
                available.push(studentId);
            }

            if (available.length === 0) {
                continue;
            }

            // 按年级权重、优先级和当前工作量排序
            // 同时考虑当天的值班次数，优先分配当天值班少的学生
            available.sort((a, b) => {
                const gradeWeightDiff = this.getStudentGradeWeight(b) - this.getStudentGradeWeight(a);
                const priorityDiff = this.getSlotPriority(b, slot.id) - this.getSlotPriority(a, slot.id);
                const workloadDiff = (studentWorkloadA[a] + studentWorkloadB[a]) - (studentWorkloadA[b] + studentWorkloadB[b]);
                const dailyDiff = studentDailyShifts[a][dayIndex] - studentDailyShifts[b][dayIndex];
                // 综合评分：年级权重30%，优先级25%，工作量25%，当天值班次数20%
                return gradeWeightDiff * 0.3 + priorityDiff * 0.25 + workloadDiff * 0.25 + dailyDiff * 0.2;
            });

            // 根据配置分配人数
            const numAvailable = available.length;
            const minPeople = this.config.minPeople || 1;
            const maxPeople = this.config.maxPeople || 3;
            const numToAssignPerShop = Math.min(maxPeople, Math.max(minPeople, Math.ceil(numAvailable / 4)));

            // A区分配
            const assignedA = new Set();
            for (let i = 0; i < numToAssignPerShop && i < available.length; i++) {
                const studentId = available[i];
                // 再次检查每天限制（因为可能在循环中已经分配了）
                if (!assignedA.has(studentId) && studentDailyShifts[studentId][dayIndex] < maxPerDay) {
                    scheduleA[slot.id].assigned.push(studentId);
                    assignedA.add(studentId);
                    studentWorkloadA[studentId]++;
                    studentDailyShifts[studentId][dayIndex]++;
                }
            }

            // B区分配（确保与A区不重复）
            for (let i = 0; i < numToAssignPerShop && i < available.length; i++) {
                const studentId = available[i];
                // 检查每天限制
                if (!assignedA.has(studentId) && 
                    !scheduleB[slot.id].assigned.includes(studentId) &&
                    studentDailyShifts[studentId][dayIndex] < maxPerDay) {
                    scheduleB[slot.id].assigned.push(studentId);
                    studentWorkloadB[studentId]++;
                    studentDailyShifts[studentId][dayIndex]++;
                }
            }
        }

        return { scheduleA, scheduleB };
    }

    /**
     * 计算某时段可用学生数
     */
    countAvailableStudents(slotId) {
        let count = 0;
        for (const student of Object.values(this.students)) {
            const slotInfo = student.freeTimeSlots[slotId];
            if (slotInfo && slotInfo.available) {
                count++;
            }
        }
        return count;
    }

    /**
     * 获取某时段可用且未超限的学生
     * @param {string} slotId - 时段ID
     * @param {Object} workloadA - A区工作量统计
     * @param {Object} workloadB - B区工作量统计
     * @param {Object} scheduleObj - 当前排班状态（用于检查每天限制）
     * @param {Object} dailyShifts - 每天值班次数统计（可选，用于性能优化）
     */
    getAvailableStudents(slotId, workloadA, workloadB, scheduleObj = null, dailyShifts = null) {
        const available = [];
        const maxPerDay = this.config.maxShiftsPerDay || 3;
        const maxPerWeek = this.config.maxShiftsPerWeek || 12;
        const dayIndex = this.getDayIndexFromSlotId(slotId);

        for (const [studentId, student] of Object.entries(this.students)) {
            const slotInfo = student.freeTimeSlots[slotId];

            // 基本条件：该时段有空课
            if (!slotInfo || !slotInfo.available) continue;

            // 检查每周上限
            const totalWorkload = (workloadA[studentId] || 0) + (workloadB[studentId] || 0);
            if (totalWorkload >= maxPerWeek) continue;

            // 检查每天上限
            if (scheduleObj && dailyShifts) {
                // 使用传入的每天统计
                if (dailyShifts[studentId] && dailyShifts[studentId][dayIndex] >= maxPerDay) continue;
            } else if (scheduleObj) {
                // 实时计算
                const dailyCount = this.getStudentDailyShifts(scheduleObj, studentId, dayIndex);
                if (dailyCount >= maxPerDay) continue;
            }

            available.push(studentId);
        }

        return available;
    }

    /**
     * 获取学生在某时段的优先级
     */
    getSlotPriority(studentId, slotId) {
        const student = this.students[studentId];
        const slotInfo = student.freeTimeSlots[slotId];
        return slotInfo && slotInfo.priority ? slotInfo.priority : 3;
    }

    /**
     * 阶段2: 约束修复 - 确保每个时段每个店至少1人，避免重复，均衡人数，检查每天限制
     */
    constraintRepair(scheduleObj) {
        const { scheduleA, scheduleB } = scheduleObj;
        const maxPerDay = this.config.maxShiftsPerDay || 3;

        // 计算平均人数
        let totalPeople = 0;
        let totalSlots = 0;
        for (const slotId in scheduleA) {
            totalPeople += scheduleA[slotId].assigned.length + scheduleB[slotId].assigned.length;
            totalSlots += 2;
        }
        const avgPeople = totalSlots > 0 ? totalPeople / totalSlots : 1;

        // 计算每天值班次数
        const dailyShifts = this.calculateAllDailyShifts(scheduleObj);

        for (const slotId in scheduleA) {
            const slotA = scheduleA[slotId];
            const slotB = scheduleB[slotId];
            const dayIndex = this.getDayIndexFromSlotId(slotId);

            // 确保A区至少1人
            while (slotA.assigned.length < this.config.minPeople) {
                const studentId = this.findBestAvailableStudent(slotId, scheduleObj, 'A', dailyShifts);
                if (studentId && !slotA.assigned.includes(studentId)) {
                    slotA.assigned.push(studentId);
                    dailyShifts[studentId][dayIndex]++;
                } else {
                    break;
                }
            }

            // 确保B区至少1人
            while (slotB.assigned.length < this.config.minPeople) {
                const studentId = this.findBestAvailableStudent(slotId, scheduleObj, 'B', dailyShifts);
                if (studentId && !slotB.assigned.includes(studentId)) {
                    slotB.assigned.push(studentId);
                    dailyShifts[studentId][dayIndex]++;
                } else {
                    break;
                }
            }

            // 检查并去除重复（A区和B区不能有相同的人）
            const duplicatesA = slotA.assigned.filter(id => slotB.assigned.includes(id));
            for (const dupId of duplicatesA) {
                const idx = slotA.assigned.indexOf(dupId);
                if (idx > -1) {
                    slotA.assigned.splice(idx, 1);
                    dailyShifts[dupId][dayIndex]--;
                }
            }

            // 检查同一店铺内是否有重复
            const uniqueA = [...new Set(slotA.assigned)];
            const uniqueB = [...new Set(slotB.assigned)];
            slotA.assigned = uniqueA;
            slotB.assigned = uniqueB;

            // 检查并修复每天值班超限的情况
            const allAssigned = [...slotA.assigned, ...slotB.assigned];
            const studentCountInSlot = {};
            allAssigned.forEach(id => {
                studentCountInSlot[id] = (studentCountInSlot[id] || 0) + 1;
            });
            
            // 如果有人在同一天值班超过限制，尝试移除
            for (const studentId of slotA.assigned) {
                if (dailyShifts[studentId][dayIndex] > maxPerDay) {
                    const idx = slotA.assigned.indexOf(studentId);
                    if (idx > -1 && slotA.assigned.length > this.config.minPeople) {
                        slotA.assigned.splice(idx, 1);
                        dailyShifts[studentId][dayIndex]--;
                    }
                }
            }
            
            for (const studentId of slotB.assigned) {
                if (dailyShifts[studentId][dayIndex] > maxPerDay) {
                    const idx = slotB.assigned.indexOf(studentId);
                    if (idx > -1 && slotB.assigned.length > this.config.minPeople) {
                        slotB.assigned.splice(idx, 1);
                        dailyShifts[studentId][dayIndex]--;
                    }
                }
            }

            // 均衡人数：如果某个店人数太多，尝试调整
            const maxPerShop = Math.ceil(avgPeople * 1.5); // 最多1.5倍平均值
            
            while (slotA.assigned.length > maxPerShop) {
                const workloadA = this.calculateStudentWorkload(scheduleObj, null, 'A');
                const studentId = slotA.assigned.reduce((maxId, id) => 
                    workloadA[id] > workloadA[maxId] ? id : maxId, slotA.assigned[0]);
                const idx = slotA.assigned.indexOf(studentId);
                if (idx > -1) {
                    slotA.assigned.splice(idx, 1);
                    dailyShifts[studentId][dayIndex]--;
                }
            }

            while (slotB.assigned.length > maxPerShop) {
                const workloadB = this.calculateStudentWorkload(scheduleObj, null, 'B');
                const studentId = slotB.assigned.reduce((maxId, id) => 
                    workloadB[id] > workloadB[maxId] ? id : maxId, slotB.assigned[0]);
                const idx = slotB.assigned.indexOf(studentId);
                if (idx > -1) {
                    slotB.assigned.splice(idx, 1);
                    dailyShifts[studentId][dayIndex]--;
                }
            }
        }

        return { scheduleA, scheduleB };
    }

    /**
     * 找到最佳可用学生（考虑每天限制）
     */
    findBestAvailableStudent(slotId, scheduleObj, targetShop, dailyShifts = null) {
        const { scheduleA, scheduleB } = scheduleObj;
        const targetSchedule = targetShop === 'A' ? scheduleA : scheduleB;
        const otherSchedule = targetShop === 'A' ? scheduleB : scheduleA;
        const maxPerDay = this.config.maxShiftsPerDay || 3;
        const dayIndex = this.getDayIndexFromSlotId(slotId);

        const available = [];
        const workloadA = this.calculateStudentWorkload(scheduleObj, null, 'A');
        const workloadB = this.calculateStudentWorkload(scheduleObj, null, 'B');

        for (const [studentId, student] of Object.entries(this.students)) {
            const slotInfo = student.freeTimeSlots[slotId];

            // 基本条件：时段有空课、未在目标店铺、未在另一店铺
            if (slotInfo && slotInfo.available && 
                !targetSchedule[slotId].assigned.includes(studentId) &&
                !otherSchedule[slotId].assigned.includes(studentId)) {
                
                // 检查每天限制
                if (dailyShifts && dailyShifts[studentId]) {
                    if (dailyShifts[studentId][dayIndex] >= maxPerDay) continue;
                }
                
                available.push(studentId);
            }
        }

        if (available.length === 0) {
            return null;
        }

        // 选择总工作量最少且当天值班最少的学生
        available.sort((a, b) => {
            const workloadDiff = (workloadA[a] + workloadB[a]) - (workloadA[b] + workloadB[b]);
            const dailyDiff = dailyShifts ? (dailyShifts[a][dayIndex] - dailyShifts[b][dayIndex]) : 0;
            // 优先考虑当天值班少的，其次考虑总工作量少的
            return dailyDiff !== 0 ? dailyDiff : workloadDiff;
        });

        return available[0];
    }

    /**
     * 计算学生在某个店铺的工作量
     */
    calculateStudentWorkload(scheduleObj, studentId, shop) {
        const { scheduleA, scheduleB } = scheduleObj;
        const targetSchedule = shop === 'A' ? scheduleA : scheduleB;
        
        if (studentId) {
            let workload = 0;
            for (const slotId in targetSchedule) {
                if (targetSchedule[slotId].assigned.includes(studentId)) {
                    workload++;
                }
            }
            return workload;
        } else {
            // 计算总工作量
            let workload = 0;
            for (const slotId in targetSchedule) {
                workload += targetSchedule[slotId].assigned.length;
            }
            return workload;
        }
    }

    /**
     * 阶段3: 局部搜索优化（模拟退火）- 增加迭代次数，优化跨店连续值班
     */
    localSearchOptimization(scheduleObj, progressCallback) {
        let current = {
            scheduleA: JSON.parse(JSON.stringify(scheduleObj.scheduleA)),
            scheduleB: JSON.parse(JSON.stringify(scheduleObj.scheduleB))
        };
        let best = {
            scheduleA: JSON.parse(JSON.stringify(scheduleObj.scheduleA)),
            scheduleB: JSON.parse(JSON.stringify(scheduleObj.scheduleB))
        };
        let bestScore = this.evaluateSchedule(current);

        let temperature = 1.0;
        const coolingRate = this.config.algorithmParams?.coolingRate || 0.99;
        const maxIterations = this.config.algorithmParams?.maxIterations || 2000;
        const earlyStopIterations = this.config.algorithmParams?.earlyStopIterations || 300;

        let noImprovementCount = 0;
        let lastBestScore = bestScore;
        let iteration = 0;

        for (iteration = 0; iteration < maxIterations; iteration++) {
            // 更新进度
            if (progressCallback && iteration % 100 === 0) {
                const percent = 40 + Math.floor((iteration / maxIterations) * 50);
                progressCallback(`优化中... ${iteration}/${maxIterations}`, percent);
            }

            // 生成邻居解
            const neighbor = this.generateNeighbor(current);

            // 计算改进
            const currentScore = this.evaluateSchedule(current);
            const neighborScore = this.evaluateSchedule(neighbor);
            const delta = neighborScore - currentScore;

            // 接受更好的解或以概率接受较差的解
            if (delta > 0 || Math.random() < Math.exp(delta / temperature)) {
                current = neighbor;

                if (neighborScore > bestScore) {
                    best = JSON.parse(JSON.stringify(neighbor));
                    bestScore = neighborScore;
                    noImprovementCount = 0;
                }
            }

            // 检查是否提前终止
            if (bestScore > lastBestScore) {
                lastBestScore = bestScore;
                noImprovementCount = 0;
            } else {
                noImprovementCount++;
            }

            if (noImprovementCount >= earlyStopIterations && iteration > 200) {
                console.log(`提前终止：连续 ${earlyStopIterations} 次迭代无改进`);
                break;
            }

            // 降温
            temperature *= coolingRate;
        }

        console.log(`最终优化迭代次数: ${iteration}`);
        return best;
    }

    /**
     * 生成邻居解 - 考虑跨店连续值班惩罚和每天限制
     */
    generateNeighbor(scheduleObj) {
        const newSchedule = {
            scheduleA: JSON.parse(JSON.stringify(scheduleObj.scheduleA)),
            scheduleB: JSON.parse(JSON.stringify(scheduleObj.scheduleB))
        };

        const operation = Math.random();
        const maxPerDay = this.config.maxShiftsPerDay || 3;
        const dailyShifts = this.calculateAllDailyShifts(newSchedule);

        if (operation < 0.25) {
            // 交换两个店铺的学生
            const slotIds = Object.keys(newSchedule.scheduleA);
            if (slotIds.length >= 2) {
                const idx1 = Math.floor(Math.random() * slotIds.length);
                let idx2 = Math.floor(Math.random() * slotIds.length);
                while (idx2 === idx1) {
                    idx2 = Math.floor(Math.random() * slotIds.length);
                }

                const slotA = newSchedule.scheduleA[slotIds[idx1]];
                const slotB = newSchedule.scheduleA[slotIds[idx2]];

                if (slotA.assigned.length > 0 && slotB.assigned.length > 0) {
                    const studentA = slotA.assigned[0];
                    const studentB = slotB.assigned[0];

                    // 检查是否可以交换（包括每天限制）
                    if (this.canSwap(studentA, studentB, slotA.slot.id, slotB.slot.id, newSchedule)) {
                        const dayIndex1 = this.getDayIndexFromSlotId(slotIds[idx1]);
                        const dayIndex2 = this.getDayIndexFromSlotId(slotIds[idx2]);
                        
                        // 检查交换后是否会违反每天限制
                        if (dailyShifts[studentA][dayIndex2] < maxPerDay && 
                            dailyShifts[studentB][dayIndex1] < maxPerDay) {
                            const idxA = slotA.assigned.indexOf(studentA);
                            const idxB = slotB.assigned.indexOf(studentB);

                            slotA.assigned[idxA] = studentB;
                            slotB.assigned[idxB] = studentA;
                            
                            // 更新每天统计
                            dailyShifts[studentA][dayIndex1]--;
                            dailyShifts[studentA][dayIndex2]++;
                            dailyShifts[studentB][dayIndex1]++;
                            dailyShifts[studentB][dayIndex2]--;
                        }
                    }
                }
            }
        } else if (operation < 0.5) {
            // 均衡人数：将人多的人移到人少的时段
            const slotIds = Object.keys(newSchedule.scheduleA);
            if (slotIds.length >= 2) {
                const idx1 = Math.floor(Math.random() * slotIds.length);
                let idx2 = Math.floor(Math.random() * slotIds.length);
                while (idx2 === idx1) {
                    idx2 = Math.floor(Math.random() * slotIds.length);
                }

                const shop = Math.random() < 0.5 ? 'A' : 'B';
                const schedule = shop === 'A' ? newSchedule.scheduleA : newSchedule.scheduleB;
                const slot1 = schedule[slotIds[idx1]];
                const slot2 = schedule[slotIds[idx2]];

                if (slot1.assigned.length > slot2.assigned.length + 1) {
                    const studentId = slot1.assigned[0];
                    const dayIndex2 = this.getDayIndexFromSlotId(slotIds[idx2]);
                    
                    // 检查移动后是否会违反每天限制
                    if (dailyShifts[studentId][dayIndex2] < maxPerDay) {
                        const idx = slot1.assigned.indexOf(studentId);
                        if (idx > -1) {
                            const dayIndex1 = this.getDayIndexFromSlotId(slotIds[idx1]);
                            slot1.assigned.splice(idx, 1);
                            slot2.assigned.push(studentId);
                            dailyShifts[studentId][dayIndex1]--;
                            dailyShifts[studentId][dayIndex2]++;
                        }
                    }
                }
            }
        } else if (operation < 0.75) {
            // 随机添加或删除学生
            const slotIds = Object.keys(newSchedule.scheduleA);
            const slotId = slotIds[Math.floor(Math.random() * slotIds.length)];
            const dayIndex = this.getDayIndexFromSlotId(slotId);
            const shop = Math.random() < 0.5 ? 'A' : 'B';
            const schedule = shop === 'A' ? newSchedule.scheduleA : newSchedule.scheduleB;
            const otherSchedule = shop === 'A' ? newSchedule.scheduleB : newSchedule.scheduleA;

            if (Math.random() < 0.5) {
                // 添加学生（检查每天限制）
                const studentId = this.findBestAvailableStudent(slotId, newSchedule, shop, dailyShifts);
                if (studentId && 
                    !otherSchedule[slotId].assigned.includes(studentId) &&
                    dailyShifts[studentId][dayIndex] < maxPerDay) {
                    schedule[slotId].assigned.push(studentId);
                    dailyShifts[studentId][dayIndex]++;
                }
            } else {
                // 删除学生
                if (schedule[slotId].assigned.length > this.config.minPeople) {
                    const idx = Math.floor(Math.random() * schedule[slotId].assigned.length);
                    const studentId = schedule[slotId].assigned[idx];
                    schedule[slotId].assigned.splice(idx, 1);
                    dailyShifts[studentId][dayIndex]--;
                }
            }
        } else {
            // 交换两个店铺的学生（跨店优化）
            const slotIds = Object.keys(newSchedule.scheduleA);
            if (slotIds.length >= 1) {
                const slotId = slotIds[Math.floor(Math.random() * slotIds.length)];
                const slotA = newSchedule.scheduleA[slotId];
                const slotB = newSchedule.scheduleB[slotId];

                if (slotA.assigned.length > 0 && slotB.assigned.length > 0) {
                    const studentA = slotA.assigned[0];
                    const studentB = slotB.assigned[0];
                    const dayIndex = this.getDayIndexFromSlotId(slotId);

                    // 交换A区和B区的学生（检查每天限制，同一天交换不影响）
                    const idxA = slotA.assigned.indexOf(studentA);
                    const idxB = slotB.assigned.indexOf(studentB);

                    slotA.assigned[idxA] = studentB;
                    slotB.assigned[idxB] = studentA;
                }
            }
        }

        return newSchedule;
    }

    /**
     * 检查是否可以交换
     */
    canSwap(studentId1, studentId2, slotId1, slotId2, scheduleObj) {
        const student1 = this.students[studentId1];
        const student2 = this.students[studentId2];
        const { scheduleA, scheduleB } = scheduleObj;

        // 检查是否会造成跨店重复
        const slot1A = scheduleA[slotId1];
        const slot1B = scheduleB[slotId1];
        const slot2A = scheduleA[slotId2];
        const slot2B = scheduleB[slotId2];

        return (
            student1.freeTimeSlots[slotId2]?.available &&
            student2.freeTimeSlots[slotId1]?.available &&
            !slot1B.assigned.includes(student1) &&
            !slot2A.assigned.includes(student2)
        );
    }

    /**
     * 评估排班质量（增强版，考虑年级匹配和每天限制）
     */
    evaluateSchedule(scheduleObj) {
        let score = 0;
        const weights = this.evaluationWeights;

        // 检查重复（严重惩罚）
        const duplicatePenalty = this.checkDuplicates(scheduleObj);
        if (duplicatePenalty > 0) {
            return -10000 * duplicatePenalty;
        }

        // 覆盖率（权重最高）
        const coverage = this.calculateCoverage(scheduleObj);
        score += coverage * weights.coverage;

        // 学生工作量均衡性
        const workloadBalance = this.calculateWorkloadBalance(scheduleObj);
        score += workloadBalance * weights.workloadBalance;

        // 学生优先级满足度
        const prioritySatisfaction = this.calculatePrioritySatisfaction(scheduleObj);
        score += prioritySatisfaction * 20;

        // 年级匹配度
        const gradeMatch = this.calculateGradeMatch(scheduleObj);
        score += gradeMatch * weights.gradeMatch;

        // 避免相邻时段跨店值班
        const avoidCrossShop = this.calculateAvoidCrossShop(scheduleObj);
        score += avoidCrossShop * weights.avoidCrossShop;

        // 人数均匀性
        const peopleBalance = this.calculatePeopleBalance(scheduleObj);
        score += peopleBalance * weights.peopleBalance;

        // 避免连续值班
        const avoidConsecutive = this.calculateAvoidConsecutive(scheduleObj);
        score += avoidConsecutive * (weights.avoidConsecutive || 20);

        // 每天值班限制（新增，严重惩罚）
        const dailyLimitScore = this.calculateDailyLimitScore(scheduleObj);
        score += dailyLimitScore * 100; // 高权重惩罚

        return score;
    }

    /**
     * 计算每天值班限制评分（违规严重惩罚）
     */
    calculateDailyLimitScore(scheduleObj) {
        const maxPerDay = this.config.maxShiftsPerDay || 3;
        const dailyShifts = this.calculateAllDailyShifts(scheduleObj);
        
        let violations = 0;
        let totalChecks = 0;
        
        for (const studentId in dailyShifts) {
            for (let day = 0; day < 7; day++) {
                totalChecks++;
                if (dailyShifts[studentId][day] > maxPerDay) {
                    // 超出越多，惩罚越重
                    violations += (dailyShifts[studentId][day] - maxPerDay);
                }
            }
        }
        
        // 返回评分：违规越多分数越低
        if (violations === 0) return 1;
        return Math.max(-10, 1 - violations * 0.5);
    }

    /**
     * 计算年级匹配度
     */
    calculateGradeMatch(scheduleObj) {
        const { scheduleA, scheduleB } = scheduleObj;
        let matchScore = 0;
        let totalSlots = 0;

        const schedules = [scheduleA, scheduleB];

        schedules.forEach(schedule => {
            for (const slotId in schedule) {
                const assigned = schedule[slotId].assigned;
                if (assigned.length > 0) {
                    // 计算该时段的平均年级权重
                    let avgGradeWeight = 0;
                    assigned.forEach(studentId => {
                        avgGradeWeight += this.getStudentGradeWeight(studentId);
                    });
                    avgGradeWeight /= assigned.length;

                    // 越接近期望权重越好
                    const expectedWeight = 0.35; // 目标平均权重
                    const diff = Math.abs(avgGradeWeight - expectedWeight);
                    matchScore += Math.max(0, 1 - diff);
                }
                totalSlots++;
            }
        });

        return totalSlots > 0 ? matchScore / totalSlots : 0;
    }

    /**
     * 检查是否有重复排班
     */
    checkDuplicates(scheduleObj) {
        let duplicateCount = 0;
        const { scheduleA, scheduleB } = scheduleObj;

        // 检查同一店铺内重复
        for (const slotId in scheduleA) {
            const assignedA = scheduleA[slotId].assigned;
            const assignedB = scheduleB[slotId].assigned;
            const uniqueA = new Set(assignedA);
            const uniqueB = new Set(assignedB);
            duplicateCount += (assignedA.length - uniqueA.size);
            duplicateCount += (assignedB.length - uniqueB.size);
        }

        // 检查跨店重复
        for (const slotId in scheduleA) {
            const slotA = scheduleA[slotId];
            const slotB = scheduleB[slotId];
            for (const studentId of slotA.assigned) {
                if (slotB.assigned.includes(studentId)) {
                    duplicateCount++;
                }
            }
        }

        return duplicateCount;
    }

    /**
     * 计算人数均匀性
     */
    calculatePeopleBalance(scheduleObj) {
        const { scheduleA, scheduleB } = scheduleObj;
        const peopleCounts = [];

        for (const slotId in scheduleA) {
            peopleCounts.push(scheduleA[slotId].assigned.length);
            peopleCounts.push(scheduleB[slotId].assigned.length);
        }

        if (peopleCounts.length === 0) {
            return 0;
        }

        const mean = peopleCounts.reduce((a, b) => a + b, 0) / peopleCounts.length;
        const variance = peopleCounts.reduce((sum, w) => sum + Math.pow(w - mean, 2), 0) / peopleCounts.length;
        const stdDev = Math.sqrt(variance);

        return stdDev > 0 ? 1 / stdDev : 1;
    }

    /**
     * 计算覆盖率
     */
    calculateCoverage(scheduleObj) {
        const { scheduleA, scheduleB } = scheduleObj;
        const totalSlots = Object.keys(scheduleA).length * 2; // 两个店
        let fulfilledSlots = 0;

        for (const slotId in scheduleA) {
            if (scheduleA[slotId].assigned.length >= this.config.minPeople &&
                scheduleB[slotId].assigned.length >= this.config.minPeople) {
                fulfilledSlots += 2;
            } else if (scheduleA[slotId].assigned.length >= this.config.minPeople) {
                fulfilledSlots += 1;
            } else if (scheduleB[slotId].assigned.length >= this.config.minPeople) {
                fulfilledSlots += 1;
            }
        }

        return totalSlots > 0 ? fulfilledSlots / totalSlots : 0;
    }

    /**
     * 计算工作量均衡性
     */
    calculateWorkloadBalance(scheduleObj) {
        const workloads = [];
        Object.values(this.students).forEach(student => {
            const workloadA = this.calculateStudentWorkload(scheduleObj, student.student.name, 'A');
            const workloadB = this.calculateStudentWorkload(scheduleObj, student.student.name, 'B');
            workloads.push(workloadA + workloadB);
        });

        if (workloads.length === 0) {
            return 0;
        }

        const mean = workloads.reduce((a, b) => a + b, 0) / workloads.length;
        const variance = workloads.reduce((sum, w) => sum + Math.pow(w - mean, 2), 0) / workloads.length;
        const stdDev = Math.sqrt(variance);

        return stdDev > 0 ? 1 / stdDev : 1;
    }

    /**
     * 计算优先级满足度
     */
    calculatePrioritySatisfaction(scheduleObj) {
        let totalPriority = 0;
        let count = 0;

        for (const shop of ['A', 'B']) {
            const schedule = shop === 'A' ? scheduleObj.scheduleA : scheduleObj.scheduleB;
            for (const slotId in schedule) {
                const assigned = schedule[slotId].assigned;
                assigned.forEach(studentId => {
                    totalPriority += this.getSlotPriority(studentId, slotId);
                    count++;
                });
            }
        }

        return count > 0 ? totalPriority / count : 0;
    }

    /**
     * 计算避免相邻时段跨店值班（新增）
     */
    calculateAvoidCrossShop(scheduleObj) {
        const { scheduleA, scheduleB } = scheduleObj;
        let crossShopCount = 0;
        let totalAdjacent = 0;

        // 获取所有时段ID并按时间排序
        const slotIds = Object.keys(scheduleA).sort();
        
        for (let i = 0; i < slotIds.length - 1; i++) {
            const currentId = slotIds[i];
            const nextId = slotIds[i + 1];
            
            const currentA = scheduleA[currentId].assigned;
            const currentB = scheduleB[currentId].assigned;
            const nextA = scheduleA[nextId].assigned;
            const nextB = scheduleB[nextId].assigned;

            // 检查相邻时段是否有跨店值班
            const currentInA = new Set(currentA);
            const currentInB = new Set(currentB);
            const nextInA = new Set(nextA);
            const nextInB = new Set(nextB);

            totalAdjacent++;

            // 如果有人在当前时段在A区，下一时段在B区，或反之
            const crossShop1 = currentA.some(id => nextB.includes(id));
            const crossShop2 = currentB.some(id => nextA.includes(id));
            
            if (crossShop1 || crossShop2) {
                crossShopCount++;
            }
        }

        return totalAdjacent > 0 ? 1 - (crossShopCount / totalAdjacent) : 1;
    }

    /**
     * 计算避免连续值班
     */
    calculateAvoidConsecutive(scheduleObj) {
        const { scheduleA, scheduleB } = scheduleObj;
        let consecutiveViolations = 0;
        let totalSlots = 0;

        // 按天组织数据
        const days = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
        const dayIndices = { mon: 0, tue: 1, wed: 2, thu: 3, fri: 4, sat: 5, sun: 6 };

        // 统计每个学生每天的值班情况
        const studentDailyShifts = {};
        Object.keys(this.students).forEach(studentId => {
            studentDailyShifts[studentId] = new Array(7).fill(0);
        });

        // 遍历所有时段
        for (const slotId in scheduleA) {
            const slotA = scheduleA[slotId];
            const slotB = scheduleB[slotId];
            const dayIndex = dayIndices[slotA.slot.day];

            slotA.assigned.forEach(studentId => {
                studentDailyShifts[studentId][dayIndex]++;
            });
            slotB.assigned.forEach(studentId => {
                studentDailyShifts[studentId][dayIndex]++;
            });
        }

        // 检查连续值班
        const maxConsecutive = this.config.maxConsecutiveDays || 3;
        Object.values(studentDailyShifts).forEach(shifts => {
            let currentConsecutive = 0;
            for (let i = 0; i < 7; i++) {
                if (shifts[i] > 0) {
                    currentConsecutive++;
                    if (currentConsecutive > maxConsecutive) {
                        consecutiveViolations++;
                    }
                } else {
                    currentConsecutive = 0;
                }
            }
        });

        // 计算平均每天的工作天数
        let totalWorkingDays = 0;
        Object.values(studentDailyShifts).forEach(shifts => {
            totalWorkingDays += shifts.filter(s => s > 0).length;
        });
        const avgWorkingDays = totalWorkingDays / Object.keys(this.students).length;

        // 返回评分：连续违规越少，分数越高
        const maxPossibleViolations = Math.max(1, Object.keys(this.students).length);
        return Math.max(0, 1 - (consecutiveViolations / maxPossibleViolations));
    }

    /**
     * 强制执行年级比例匹配
     */
    enforceGradeRatio(scheduleObj) {
        const { scheduleA, scheduleB } = scheduleObj;
        const newScheduleA = JSON.parse(JSON.stringify(scheduleA));
        const newScheduleB = JSON.parse(JSON.stringify(scheduleB));

        // 计算总班次数和各年级期望班次
        let totalShifts = 0;
        for (const slotId in newScheduleA) {
            totalShifts += newScheduleA[slotId].assigned.length + newScheduleB[slotId].assigned.length;
        }

        const expectedShifts = {};
        for (const grade in this.gradeWeights) {
            expectedShifts[grade] = Math.round(totalShifts * this.gradeWeights[grade]);
        }

        // 统计当前各年级实际班次
        const actualShifts = {};
        for (const grade in this.gradeWeights) {
            actualShifts[grade] = 0;
        }

        for (const slotId in newScheduleA) {
            newScheduleA[slotId].assigned.forEach(studentId => {
                const grade = this.parseStudentGrade(this.students[studentId].student.grade);
                actualShifts[grade] = (actualShifts[grade] || 0) + 1;
            });
            newScheduleB[slotId].assigned.forEach(studentId => {
                const grade = this.parseStudentGrade(this.students[studentId].student.grade);
                actualShifts[grade] = (actualShifts[grade] || 0) + 1;
            });
        }

        // 调整年级比例（多轮迭代调整）
        for (let iteration = 0; iteration < 5; iteration++) {
            let changed = false;

            // 找出超出期望的年级和不足的年级
            const excessGrades = [];
            const deficitGrades = [];

            for (const grade in this.gradeWeights) {
                const diff = actualShifts[grade] - expectedShifts[grade];
                if (diff > 0) {
                    excessGrades.push({ grade, diff });
                } else if (diff < 0) {
                    deficitGrades.push({ grade, diff: -diff });
                }
            }

            // 尝试替换：将超出年级的学生替换为不足年级的学生
            for (const excess of excessGrades) {
                for (const deficit of deficitGrades) {
                    if (excess.diff <= 0 || deficit.diff <= 0) break;

                    // 找一个可以替换的位置
                    for (const slotId in newScheduleA) {
                        if (excess.diff <= 0) break;

                        const slotA = newScheduleA[slotId];
                        const slotB = newScheduleB[slotId];

                        // 尝试替换A区
                        for (let i = 0; i < slotA.assigned.length; i++) {
                            const studentId = slotA.assigned[i];
                            const grade = this.parseStudentGrade(this.students[studentId].student.grade);

                            if (grade === excess.grade) {
                                // 找一个可用的不足年级学生
                                for (const [candidateId, candidate] of Object.entries(this.students)) {
                                    const candidateGrade = this.parseStudentGrade(candidate.student.grade);
                                    if (candidateGrade === deficit.grade && 
                                        candidate.freeTimeSlots[slotId]?.available &&
                                        !slotA.assigned.includes(candidateId) &&
                                        !slotB.assigned.includes(candidateId)) {
                                        // 替换
                                        slotA.assigned[i] = candidateId;
                                        actualShifts[excess.grade]--;
                                        actualShifts[deficit.grade]++;
                                        excess.diff--;
                                        deficit.diff--;
                                        changed = true;
                                        break;
                                    }
                                }
                            }
                        }

                        // 尝试替换B区
                        for (let i = 0; i < slotB.assigned.length; i++) {
                            const studentId = slotB.assigned[i];
                            const grade = this.parseStudentGrade(this.students[studentId].student.grade);

                            if (grade === excess.grade) {
                                for (const [candidateId, candidate] of Object.entries(this.students)) {
                                    const candidateGrade = this.parseStudentGrade(candidate.student.grade);
                                    if (candidateGrade === deficit.grade && 
                                        candidate.freeTimeSlots[slotId]?.available &&
                                        !slotA.assigned.includes(candidateId) &&
                                        !slotB.assigned.includes(candidateId)) {
                                        slotB.assigned[i] = candidateId;
                                        actualShifts[excess.grade]--;
                                        actualShifts[deficit.grade]++;
                                        excess.diff--;
                                        deficit.diff--;
                                        changed = true;
                                        break;
                                    }
                                }
                            }
                        }
                    }
                }
            }

            if (!changed) break;
        }

        return { scheduleA: newScheduleA, scheduleB: newScheduleB };
    }

    /**
     * 生成统计信息
     */
    generateStatistics(scheduleObj) {
        const { scheduleA, scheduleB } = scheduleObj;
        
        const totalShiftsA = Object.values(scheduleA).reduce((sum, slot) => sum + slot.assigned.length, 0);
        const totalShiftsB = Object.values(scheduleB).reduce((sum, slot) => sum + slot.assigned.length, 0);
        
        // 计算每天值班统计
        const dailyShifts = this.calculateAllDailyShifts(scheduleObj);
        const maxPerDay = this.config.maxShiftsPerDay || 3;
        
        const studentStats = {};
        Object.values(this.students).forEach(student => {
            const studentId = student.student.name;
            const shiftsA = this.calculateStudentWorkload(scheduleObj, studentId, 'A');
            const shiftsB = this.calculateStudentWorkload(scheduleObj, studentId, 'B');
            
            // 检查是否有超出每天限制的情况
            const dailyViolations = dailyShifts[studentId] ? 
                dailyShifts[studentId].filter(count => count > maxPerDay).length : 0;
            
            studentStats[studentId] = {
                name: studentId,
                totalShifts: shiftsA + shiftsB,
                shiftsA: shiftsA,
                shiftsB: shiftsB,
                dailyShifts: dailyShifts[studentId] || new Array(7).fill(0),
                dailyViolations: dailyViolations
            };
        });

        const unfulfilledSlots = [];
        for (const slotId in scheduleA) {
            if (scheduleA[slotId].assigned.length < this.config.minPeople ||
                scheduleB[slotId].assigned.length < this.config.minPeople) {
                unfulfilledSlots.push(slotId);
            }
        }

        // 统计每天限制违规总数
        let totalDailyViolations = 0;
        for (const studentId in dailyShifts) {
            for (let day = 0; day < 7; day++) {
                if (dailyShifts[studentId][day] > maxPerDay) {
                    totalDailyViolations++;
                }
            }
        }

        return {
            totalShiftsA,
            totalShiftsB,
            studentStats,
            coverageRate: this.calculateCoverage(scheduleObj),
            unfulfilledSlots,
            totalDailyViolations,
            dailyShiftsConfig: maxPerDay
        };
    }
}